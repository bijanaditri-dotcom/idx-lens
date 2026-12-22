from datetime import date, timedelta
import random

import pytest
from conftest import load_module


@pytest.fixture
def model(monkeypatch):
    return load_module("idx_test_model", "ml/evaluate.py", monkeypatch)


def weekdays(count):
    day, result = date(2021, 1, 4), []
    while len(result) < count:
        if day.weekday() < 5:
            result.append(day.isoformat())
        day += timedelta(days=1)
    return result


def walk(seed, count=700):
    rng, price, bars = random.Random(seed), 1000.0, []
    for day in weekdays(count):
        price *= 1 + rng.gauss(0, 0.015)
        bars.append((day, price, rng.randint(1000, 5000)))
    return bars


@pytest.fixture
def rows(model):
    return model.build_rows({"AAAA.JK": walk(1), "BBBB.JK": walk(2)}, walk(3))


def test_target_is_the_return_five_sessions_ahead(model):
    bars = walk(1, 40)
    row = model.build_rows({"AAAA.JK": bars}, [])[0]
    assert (row["date"], row["target_date"]) == (bars[20][0], bars[25][0])
    assert row["target"] == pytest.approx(bars[25][1] / bars[20][1] - 1)


def test_features_do_not_change_when_the_future_changes(model):
    history, index = {"AAAA.JK": walk(1, 60), "BBBB.JK": walk(2, 60)}, walk(3, 60)

    def shocked(bars):
        return bars[:31] + [(day, price * 9, volume * 9) for day, price, volume in bars[31:]]

    today = index[30][0]

    def features(history, index):
        return [r["features"] for r in model.build_rows(history, index) if r["date"] <= today]

    before = features(history, index)
    assert len(before) == 22
    assert features({k: shocked(v) for k, v in history.items()}, shocked(index)) == before


def test_training_targets_end_before_each_test_window(model, rows):
    folds, holdout = model.windows(sorted({row["date"] for row in rows}))
    assert len(folds) == model.FOLDS
    assert folds[-1][1] < holdout[0]
    for first, last in [*folds, holdout]:
        train, test = model.split(rows, first, last)
        assert train and test
        assert max(row["target_date"] for row in train) < min(row["date"] for row in test)


def test_validation_never_reads_the_holdout(model, rows):
    seen = []

    def spy(train, test):
        seen.extend(row["target_date"] for row in train + test)
        return [0.0] * len(test)

    report = model.evaluate(rows, fit_predict=spy)
    assert max(seen) < report["holdout_from"]
    assert model.evaluate(rows, final_holdout=True, fit_predict=spy)["periods"][0]["test_from"] == report["holdout_from"]


def test_scores_a_perfect_forecast_and_the_zero_baseline(model, rows):
    report = model.evaluate(rows, fit_predict=lambda train, test: [row["target"] for row in test])
    perfect, zero = report["models"]["xgboost"], report["models"]["zero_return"]
    assert perfect["mae"] == 0 and perfect["direction_accuracy"] == 1
    assert perfect["mae_minus_zero_95"][1] < 0
    assert zero["direction_accuracy"] is None and zero["mae_minus_zero_95"] == [0, 0]
    assert "error is below" in model.describe(report)


def test_short_or_duplicated_history_is_rejected(model):
    with pytest.raises(model.EvaluationError, match="Import several years"):
        model.evaluate(model.build_rows({"AAAA.JK": walk(1, 100)}, []))
    bar = {"ticker": "AAAA.JK", "bar_time": "2026-10-29T02:00:00Z", "adj_close": 100.0, "volume": 1}
    with pytest.raises(model.EvaluationError, match="Duplicate"):
        model.clean_bars([bar, {**bar, "bar_time": "2026-10-29T09:14:00Z"}])


def test_xgboost_finds_no_edge_in_random_prices(model, rows):
    pytest.importorskip("xgboost")
    report = model.evaluate(rows)
    assert "not clearly below" in model.describe(report)
