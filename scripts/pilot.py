"""CPU installation check using the bundled sklearn Wine data."""
import os
import tempfile
import time
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
config = tomllib.loads((ROOT / "configs/pilot.toml").read_text())
os.environ["MPLCONFIGDIR"] = str(ROOT / ".cache/matplotlib")
for key in ("LOKY_MAX_CPU_COUNT", "OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[key] = str(config["cpus"])

import numpy as np
from autogluon.tabular import TabularPredictor
from sklearn.datasets import load_wine
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import train_test_split


def main():
    data = load_wine(as_frame=True).frame
    train, test = train_test_split(
        data, test_size=config["holdout"], random_state=config["seed"],
        stratify=data.target,
    )
    features = test.drop(columns="target")
    print(f"Wine train={len(train)}, test={len(test)}")
    with tempfile.TemporaryDirectory(dir=ROOT / "models") as folder:
        path = str(Path(folder) / "wine")
        start = time.perf_counter()
        predictor = TabularPredictor(
            label="target", path=path, problem_type="multiclass",
            eval_metric="accuracy",
        ).fit(
            train_data=train, num_cpus=config["cpus"], num_gpus=0,
            hyperparameters={name: {} for name in config["models"]},
            presets="medium_quality", fit_strategy="sequential",
        )
        print(f"Fit seconds={time.perf_counter() - start:.3f}")
        board = predictor.leaderboard(silent=True)
        print(board[["model", "score_val", "fit_time"]].to_string(index=False))
        print("Best:", predictor.model_best)
        if len(board[~board.model.str.startswith("WeightedEnsemble")]) < len(config["models"]):
            raise RuntimeError("Missing candidate, inspect training log")
        predictions = predictor.predict(features)
        restored = TabularPredictor.load(path)
        np.testing.assert_array_equal(predictions, restored.predict(features))
        probabilities = restored.predict_proba(features)
        assert probabilities.shape == (len(test), 3)
        np.testing.assert_allclose(probabilities.sum(axis=1), 1, atol=1e-5)
        print("Reload OK. Accuracy:", accuracy_score(test.target, predictions))
        print("Macro F1:", f1_score(test.target, predictions, average="macro"))


if __name__ == "__main__":
    main()
