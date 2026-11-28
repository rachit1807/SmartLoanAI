# Public benchmark dataset

SmartLoan's research comparison uses the **South German Credit** dataset from the UCI Machine Learning Repository.

- Official dataset: https://archive.ics.uci.edu/dataset/522/south%2Bgerman%2Bcredit
- DOI: https://doi.org/10.24432/C5X89F
- License: Creative Commons Attribution 4.0 International (CC BY 4.0)
- Records: 1,000
- Predictors: 20
- Target: credit risk (700 good-credit records and 300 bad-credit records)
- Missing values: none reported
- Period: 1973–1975

The dataset is used only for a reproducible research benchmark. It does not train or replace the model used by the deployed demonstration application. The source data are historical German records and bad-credit cases were oversampled, so results must not be interpreted as present-day Indian lending performance or as evidence of fairness.

Run the evaluation from the repository root with:

```bash
backend/venv/bin/python backend/research/evaluate_public_benchmark.py
```

If local certificate settings prevent Python from downloading the archive, first download the same official URL with a browser or `curl`, then pass it with `--archive /path/to/south-german-credit.zip`.

The script compares a dummy baseline, Logistic Regression, Decision Tree and Random Forest on the same stratified split and reports accuracy, bad-credit precision/recall/F1, ROC-AUC, PR-AUC, Brier score, five-fold training cross-validation and confusion matrices.
