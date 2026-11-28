"""Evaluate standard classifiers on the public South German Credit dataset.

This script does not train or replace SmartLoan's deployed demonstration model.
It downloads the official UCI archive, uses one stratified split for every model,
and prints a JSON report that can be saved as benchmark_metrics.json.
"""
from __future__ import annotations

import io
import json
import argparse
import urllib.request
import zipfile
from datetime import date

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier

DATASET_URL = "https://archive.ics.uci.edu/static/public/522/south+german+credit.zip"
DATASET_DOI = "10.24432/C5X89F"
TARGET = "kredit"
NUMERIC = ["laufzeit", "hoehe", "alter"]


def load_dataset(archive_path: str | None = None) -> pd.DataFrame:
    if archive_path:
        with open(archive_path, "rb") as source:
            archive = source.read()
    else:
        request = urllib.request.Request(DATASET_URL, headers={"User-Agent": "SmartLoanAI research evaluation"})
        with urllib.request.urlopen(request, timeout=30) as response:
            archive = response.read()
    with zipfile.ZipFile(io.BytesIO(archive)) as bundle:
        with bundle.open("SouthGermanCredit.asc") as dataset:
            return pd.read_csv(dataset, sep=r"\s+")


def evaluate(archive_path: str | None = None) -> dict:
    frame = load_dataset(archive_path)
    features = frame.drop(columns=[TARGET])
    # UCI codes bad credit as 0. Remap it to 1 so risk is the positive class.
    risk_target = (frame[TARGET] == 0).astype(int)
    categorical = [column for column in features.columns if column not in NUMERIC]
    preprocessor = ColumnTransformer([
        ("numeric", StandardScaler(), NUMERIC),
        ("categorical", OneHotEncoder(handle_unknown="ignore"), categorical),
    ])
    models = {
        "Dummy baseline": DummyClassifier(strategy="prior"),
        "Logistic Regression": LogisticRegression(max_iter=2000, class_weight="balanced", random_state=42),
        "Decision Tree": DecisionTreeClassifier(max_depth=5, min_samples_leaf=12, class_weight="balanced", random_state=42),
        "Random Forest": RandomForestClassifier(n_estimators=400, min_samples_leaf=4, class_weight="balanced", random_state=42, n_jobs=-1),
    }
    x_train, x_test, y_train, y_test = train_test_split(
        features, risk_target, test_size=0.20, random_state=42, stratify=risk_target
    )
    folds = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    results = {}
    for name, estimator in models.items():
        pipeline = Pipeline([("preprocess", preprocessor), ("model", estimator)])
        cv_f1 = cross_val_score(pipeline, x_train, y_train, cv=folds, scoring="f1")
        pipeline.fit(x_train, y_train)
        predicted = pipeline.predict(x_test)
        probability = pipeline.predict_proba(x_test)[:, 1]
        tn, fp, fn, tp = confusion_matrix(y_test, predicted).ravel()
        results[name] = {
            "accuracy": round(accuracy_score(y_test, predicted), 4),
            "precision_bad_credit": round(precision_score(y_test, predicted, zero_division=0), 4),
            "recall_bad_credit": round(recall_score(y_test, predicted, zero_division=0), 4),
            "f1_bad_credit": round(f1_score(y_test, predicted, zero_division=0), 4),
            "roc_auc": round(roc_auc_score(y_test, probability), 4),
            "pr_auc": round(average_precision_score(y_test, probability), 4),
            "brier_score": round(brier_score_loss(y_test, probability), 4),
            "cv_f1_mean": round(float(cv_f1.mean()), 4),
            "cv_f1_std": round(float(cv_f1.std()), 4),
            "confusion_matrix": {"true_negative": int(tn), "false_positive": int(fp), "false_negative": int(fn), "true_positive": int(tp)},
        }
    return {
        "generated_on": date.today().isoformat(),
        "separation_notice": "Research benchmark only. It is separate from the deployed SmartLoan demonstration model and does not make live loan decisions.",
        "dataset": {
            "name": "South German Credit",
            "source": "UCI Machine Learning Repository",
            "doi": DATASET_DOI,
            "url": "https://archive.ics.uci.edu/dataset/522/south%2Bgerman%2Bcredit",
            "license": "CC BY 4.0",
            "rows": int(len(frame)),
            "predictors": int(features.shape[1]),
            "bad_credit_rows": int(risk_target.sum()),
            "good_credit_rows": int((1 - risk_target).sum()),
            "missing_values": int(frame.isna().sum().sum()),
            "period": "1973–1975",
        },
        "method": {
            "split": "80% training / 20% test, stratified, random seed 42",
            "cross_validation": "5-fold stratified cross-validation on the training set",
            "positive_class": "Bad credit risk",
            "preprocessing": "Standard scaling for duration, amount and age; one-hot encoding for coded categorical predictors.",
        },
        "limitations": [
            "The data are historical German credit records from 1973–1975, not current Indian lending data.",
            "Bad-credit records were deliberately oversampled in the source dataset.",
            "These metrics demonstrate a reproducible comparison, not production readiness or fairness.",
        ],
        "models": results,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--archive", help="Optional local copy of the official UCI ZIP archive")
    arguments = parser.parse_args()
    print(json.dumps(evaluate(arguments.archive), indent=2))
