import math
import os

import joblib
import pandas as pd
from ml.features import FEATURES, application_frame, training_frame


MODEL_PATH = os.path.join(os.path.dirname(__file__), "ml", "loan_pipeline.joblib")
model = joblib.load(MODEL_PATH)
TRAINING_DATA_PATH = os.path.join(os.path.dirname(__file__), "ml", "loan_data.csv")
ASSESSMENT_NOTICE = "The model score is an educational, uncalibrated estimate. Local sensitivity factors show how this model reacted compared with training-data reference values; they are not causal reasons or a bank decision."


def _approved_probability(frame):
    probabilities = model.predict_proba(frame)[0]
    classes = list(model.classes_)
    return float(probabilities[classes.index(1)]) if 1 in classes else float(max(probabilities))


def _reference_values():
    training = training_frame(pd.read_csv(TRAINING_DATA_PATH))
    values = {}
    for column in FEATURES:
        clean = training[column].dropna()
        if clean.empty:
            continue
        values[column] = float(clean.median()) if pd.api.types.is_numeric_dtype(clean) else clean.mode().iloc[0]
    return values


REFERENCE_VALUES = _reference_values()
FEATURE_LABELS = {
    "Credit_History": "credit history",
    "ApplicantIncome": "monthly income",
    "CoapplicantIncome": "co-applicant income",
    "LoanAmount": "requested loan amount",
    "Loan_Amount_Term": "repayment term",
    "Education": "education",
    "Self_Employed": "employment type",
    "Property_Area": "property area",
    "Gender": "gender field",
    "Married": "marital-status field",
    "Dependents": "dependants field",
}


def explain_prediction(frame, base_probability, limit=5):
    """Return local reference sensitivity without claiming causal explanations."""
    factors = []
    for feature in FEATURES:
        if feature not in REFERENCE_VALUES:
            continue
        changed = frame.copy()
        original = changed.iloc[0][feature]
        reference = REFERENCE_VALUES[feature]
        if str(original) == str(reference):
            continue
        changed.at[changed.index[0], feature] = reference
        effect = (base_probability - _approved_probability(changed)) * 100
        if abs(effect) < 0.5:
            continue
        direction = "supported" if effect > 0 else "reduced"
        factors.append({
            "feature": FEATURE_LABELS.get(feature, feature),
            "direction": direction,
            "effect_percentage_points": round(abs(effect), 1),
            "text": f"The entered {FEATURE_LABELS.get(feature, feature)} {direction} the model score by about {abs(effect):.1f} percentage points relative to the training-data reference value.",
        })
    factors.sort(key=lambda item: item["effect_percentage_points"], reverse=True)
    return factors[:limit]


def manual_review_required(approval_probability):
    """Near-boundary scores receive human attention; this never decides a loan."""
    return 40 <= float(approval_probability) <= 60


def calculate_financial_health(data):
    """Return a score, plain-language reasons, and useful suggestions.

    The frontend sends income and loan_amount in Indian rupees.
    """
    score = 0
    reasons = []
    suggestions = []
    income = float(data["income"])
    coapplicant_income = float(data["coapplicant_income"])
    loan_amount = float(data["loan_amount"])

    if data["credit_history"] == "Good":
        score += 35
        reasons.append("Good Credit History")
    else:
        reasons.append("Poor Credit History")
        suggestions.append("Improve your credit history")

    if income >= 25000:
        score += 20
        reasons.append("High Monthly Income")
    elif income >= 15000:
        score += 15
        reasons.append("Stable Monthly Income")
    elif income >= 8000:
        score += 10
        reasons.append("Average Monthly Income")
        suggestions.append("Increase monthly income")
    else:
        score += 5
        reasons.append("Low Monthly Income")
        suggestions.append("Increase monthly income")

    if coapplicant_income >= 5000:
        score += 10
        reasons.append("Strong Co-applicant Income")
    else:
        suggestions.append("Add a co-applicant with stable income")

    if data["education"] == "Graduate":
        score += 10
        reasons.append("Graduate Applicant")
    else:
        suggestions.append("Higher education can strengthen your profile")

    if data["employment_status"] == "Employed":
        score += 10
        reasons.append("Stable Employment")
    else:
        score += 5
        reasons.append("Self Employed")
        suggestions.append("Maintain stable business income")

    if data["married"] == "Yes":
        score += 5

    if data["property_area"] == "Urban":
        score += 5
        reasons.append("Urban Property")
    elif data["property_area"] == "Semiurban":
        score += 3
        reasons.append("Semiurban Property")

    # The original 150 limit was for a dataset expressed in thousands.
    if loan_amount <= 150000:
        score += 5
        reasons.append("Affordable Loan Amount")
    else:
        suggestions.append("Reduce the requested loan amount")

    score = min(score, 100)
    health = "Excellent" if score >= 90 else "Good" if score >= 75 else "Average" if score >= 55 else "Poor"
    return score, health, reasons, suggestions


def calculate_emi(loan_amount, months, annual_rate=10.5):
    """Calculate repayment values from a rupee principal and a term in months."""
    principal = float(loan_amount)
    term_months = int(months)
    monthly_rate = annual_rate / 1200

    if principal <= 0 or term_months <= 0:
        raise ValueError("Loan amount and loan term must be greater than zero.")

    emi = principal / term_months if monthly_rate == 0 else (
        principal * monthly_rate * math.pow(1 + monthly_rate, term_months)
        / (math.pow(1 + monthly_rate, term_months) - 1)
    )
    total_payment = emi * term_months
    total_interest = total_payment - principal
    return round(emi, 2), round(total_interest, 2), round(total_payment, 2)


def predict_loan(data):
    financial_score, financial_health, reasons, suggestions = calculate_financial_health(data)
    loan_amount_rupees = float(data["loan_amount"])

    # Identical raw categories and preprocessing to the training pipeline.
    dataframe = application_frame(data)
    prediction = model.predict(dataframe)[0]
    raw_approved_probability = _approved_probability(dataframe)
    approved_probability = round(raw_approved_probability * 100)
    explanation_factors = explain_prediction(dataframe, raw_approved_probability)

    if prediction == 1:
        status = "Approved"
        risk_level = "Low" if approved_probability >= 70 else "Medium"
    else:
        status = "Rejected"
        risk_level = "High" if approved_probability < 40 else "Medium"

    monthly_emi, total_interest, total_payment = calculate_emi(
        loan_amount_rupees, int(data["loan_term"])
    )
    return {
        "status": status,
        "approval_probability": approved_probability,
        "risk_level": risk_level,
        "financial_score": financial_score,
        "financial_health": financial_health,
        "ai_reasons": [factor["text"] for factor in explanation_factors],
        "financial_reasons": reasons,
        "ai_suggestions": suggestions,
        "explanation_factors": explanation_factors,
        "manual_review_required": manual_review_required(approved_probability),
        "manual_review_reason": "The model score is close to its decision boundary, so a human reviewer should examine the application and documents." if manual_review_required(approved_probability) else None,
        "monthly_emi": monthly_emi,
        "total_interest": total_interest,
        "total_payment": total_payment,
        "assessment_notice": ASSESSMENT_NOTICE,
    }
