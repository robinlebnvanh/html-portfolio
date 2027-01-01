from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.money_repository import (
    delete_wallet,
    create_category,
    create_transaction,
    create_wallet,
    list_categories,
    list_transactions,
    list_wallets,
    money_dashboard,
    money_overview,
    seed_default_categories,
    update_category,
)
from app.sqlalchemy_tables import metadata


def session() -> Session:
    engine = create_engine("sqlite:///:memory:")
    metadata.create_all(engine)
    return Session(engine)


def test_wallet_currency_and_balances_are_separate() -> None:
    db = session()
    aud = create_wallet(db, {"name": "Bank", "currency": "AUD", "opening_balance": 100})
    vnd = create_wallet(db, {"name": "Vietnam cash", "currency": "VND", "opening_balance": 1000000})
    assert aud["balance"] == 100
    assert vnd["balance"] == 1000000
    create_transaction(db, {"date": "2026-12-29", "type": "income", "amount": 50, "wallet_id": aud["id"]})
    create_transaction(db, {"date": "2026-12-29", "type": "expense", "amount": 20, "wallet_id": vnd["id"]})
    balances = {item["currency"]: item["balance"] for item in list_wallets(db)["wallets"]}
    assert balances == {"AUD": 150, "VND": 999980}


def test_category_is_one_level_and_transaction_type_matches() -> None:
    db = session()
    seed_default_categories(db)
    categories = list_categories(db)["categories"]
    parent = next(item for item in categories if item["name"] == "Food & Dining")
    child = create_category(db, {"name": "Coffee", "type": "expense", "parent_id": parent["id"]})
    assert child["parent_id"] == parent["id"]
    try:
        create_category(db, {"name": "Too deep", "type": "expense", "parent_id": child["id"]})
        assert False, "expected one-level validation"
    except ValueError as error:
        assert "one child" in str(error)


def test_transaction_and_overview() -> None:
    db = session()
    wallet = create_wallet(db, {"name": "Bank", "currency": "AUD"})
    seed_default_categories(db)
    category = next(item for item in list_categories(db)["categories"] if item["name"] == "Food & Dining")
    create_transaction(db, {"date": "2026-12-29", "type": "expense", "amount": 25, "wallet_id": wallet["id"], "category_id": category["id"]})
    result = list_transactions(db)
    assert result["total"] == 1
    overview = money_overview(db, "AUD")
    assert overview["expense"] == 25
    assert overview["net"] == -25
    dashboard = money_dashboard(db, "AUD")
    assert dashboard["overview"]["expense"] == 25
    assert dashboard["transactions"]["total"] == 1


def test_wallet_with_history_cannot_be_deleted() -> None:
    db = session()
    wallet = create_wallet(db, {"name": "Old wallet", "currency": "AUD"})
    create_transaction(db, {"date": "2026-12-29", "type": "income", "amount": 10, "wallet_id": wallet["id"]})
    try:
        delete_wallet(db, wallet["id"])
        assert False, "expected linked wallet protection"
    except ValueError as error:
        assert "linked transactions" in str(error)
    assert list_transactions(db)["total"] == 1


def test_empty_wallet_can_be_deleted() -> None:
    db = session()
    wallet = create_wallet(db, {"name": "Empty wallet", "currency": "AUD"})
    assert delete_wallet(db, wallet["id"]) is True
    assert list_wallets(db)["total"] == 0


def test_loan_tracks_principal_separately_from_interest_and_wallet_cash() -> None:
    from app.money_repository import create_loan, create_loan_payment, list_loans

    db = session()
    wallet = create_wallet(db, {"name": "Bank", "currency": "AUD", "opening_balance": 1000})
    loan = create_loan(db, {
        "direction": "receivable", "counterparty": "Alex", "principal_amount": 300,
        "currency": "AUD", "start_date": "2027-01-01", "wallet_id": wallet["id"],
    })
    assert loan["principal_outstanding"] == 300
    assert list_wallets(db)["wallets"][0]["balance"] == 700

    updated = create_loan_payment(db, loan["id"], {
        "date": "2027-01-02", "principal_amount": 100, "interest_amount": 10,
        "wallet_id": wallet["id"],
    })
    assert updated["principal_outstanding"] == 200
    assert updated["principal_paid"] == 100
    assert updated["interest_paid"] == 10
    assert list_wallets(db)["wallets"][0]["balance"] == 810
    assert list_loans(db)["totals"]["AUD"]["receivable"] == 200


def test_payable_loan_settles_and_rejects_excess_principal() -> None:
    from app.money_repository import create_loan, create_loan_payment

    db = session()
    wallet = create_wallet(db, {"name": "Bank", "currency": "AUD", "opening_balance": 0})
    loan = create_loan(db, {
        "direction": "payable", "counterparty": "Bank", "principal_amount": 500,
        "currency": "AUD", "start_date": "2027-01-01", "wallet_id": wallet["id"],
    })
    assert create_loan_payment(db, loan["id"], {
        "date": "2027-01-02", "principal_amount": 500, "interest_amount": 25,
        "wallet_id": wallet["id"],
    })["status"] == "settled"
    try:
        create_loan_payment(db, loan["id"], {"date": "2027-01-03", "principal_amount": 1, "wallet_id": wallet["id"]})
        assert False, "expected settled loan protection"
    except ValueError as error:
        assert "not open" in str(error)


def test_custom_category_can_be_edited_but_used_category_cannot_be_deleted() -> None:
    db = session()
    wallet = create_wallet(db, {"name": "Bank", "currency": "AUD"})
    category = create_category(db, {"name": "Coffee", "type": "expense"})
    edited = update_category(db, category["id"], {"name": "Coffee shops", "type": "expense", "parent_id": None})
    assert edited["name"] == "Coffee shops"
    create_transaction(db, {"date": "2026-12-29", "type": "expense", "amount": 5, "wallet_id": wallet["id"], "category_id": category["id"]})
    try:
        from app.money_repository import archive_category
        archive_category(db, category["id"])
        assert False, "expected linked category protection"
    except ValueError as error:
        assert "linked transactions" in str(error)
