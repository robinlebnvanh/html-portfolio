"""Persistence and calculations for the Admin personal finance module."""

from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from sqlalchemy import and_, delete, desc, func, insert, or_, select, update
from sqlalchemy.orm import Session

from app.sqlalchemy_tables import (
    money_categories,
    money_loan_payments,
    money_loans,
    money_transactions,
    money_wallets,
    weekly_payments,
)


SUPPORTED_CURRENCIES = {"AUD", "VND"}
CATEGORY_TYPES = {"income", "expense"}
TRANSACTION_TYPES = {"expense", "income", "transfer", "adjustment"}
LOAN_DIRECTIONS = {"receivable", "payable"}
MONEY_QUANTUM = Decimal("0.01")

DEFAULT_CATEGORIES = (
    ("Food & Dining", "expense", None),
    ("Groceries", "expense", "Food & Dining"),
    ("Restaurants", "expense", "Food & Dining"),
    ("Transport", "expense", None),
    ("Public Transport", "expense", "Transport"),
    ("Fuel", "expense", "Transport"),
    ("Housing", "expense", None),
    ("Rent", "expense", "Housing"),
    ("Utilities", "expense", "Housing"),
    ("Subscriptions", "expense", None),
    ("Other Expense", "expense", None),
    ("Employment", "income", None),
    ("Cleaning", "income", "Employment"),
    ("Salary", "income", "Employment"),
    ("Other Income", "income", None),
    ("Gift", "income", "Other Income"),
)


def _iso(value: Any) -> str:
    return value.isoformat() if hasattr(value, "isoformat") else str(value)


def _money(value: Any) -> float:
    return float(Decimal(str(value or 0)).quantize(MONEY_QUANTUM, rounding=ROUND_HALF_UP))


def _date(value: str) -> str:
    try:
        return datetime.strptime(str(value), "%Y-%m-%d").date().isoformat()
    except (TypeError, ValueError) as error:
        raise ValueError("date must use YYYY-MM-DD") from error


def _wallet(row: dict[str, Any], balance: Decimal = Decimal("0")) -> dict[str, Any]:
    return {
        "id": row["id"], "name": row["name"], "wallet_type": row["wallet_type"],
        "currency": row["currency"], "opening_balance": _money(row["opening_balance"]),
        "balance": _money(Decimal(str(row["opening_balance"] or 0)) + balance),
        "is_tax_reserve": bool(row["is_tax_reserve"]),
        "include_in_total": bool(row["include_in_total"]),
        "archived_at": row["archived_at"], "created_at": _iso(row["created_at"]), "updated_at": _iso(row["updated_at"]),
    }


def _wallet_balances(session: Session, wallet_ids: list[int] | None = None) -> dict[int, Decimal]:
    query = select(money_transactions.c.wallet_id, money_transactions.c.to_wallet_id, money_transactions.c.transaction_type, money_transactions.c.amount)
    if wallet_ids:
        query = query.where(or_(money_transactions.c.wallet_id.in_(wallet_ids), money_transactions.c.to_wallet_id.in_(wallet_ids)))
    balances: dict[int, Decimal] = {}
    for row in session.execute(query).mappings():
        amount = Decimal(str(row["amount"] or 0))
        source = row["wallet_id"]
        target = row["to_wallet_id"]
        if row["transaction_type"] in {"income", "adjustment"}:
            balances[source] = balances.get(source, Decimal("0")) + amount
        elif row["transaction_type"] == "expense":
            balances[source] = balances.get(source, Decimal("0")) - amount
        elif row["transaction_type"] == "transfer":
            balances[source] = balances.get(source, Decimal("0")) - amount
            if target:
                balances[target] = balances.get(target, Decimal("0")) + amount
    return balances


def _category(row: dict[str, Any], parent_name: str | None = None) -> dict[str, Any]:
    return {
        "id": row["id"], "name": row["name"], "type": row["category_type"], "parent_id": row["parent_id"],
        "parent_name": parent_name, "color": row["color"], "icon": row["icon"],
        "is_system": bool(row["is_system"]), "archived_at": row["archived_at"],
    }


def seed_default_categories(session: Session) -> None:
    existing = {row["name"]: row["id"] for row in session.execute(select(money_categories)).mappings() if row["parent_id"] is None}
    for name, category_type, parent_name in DEFAULT_CATEGORIES:
        parent_id = existing.get(parent_name) if parent_name else None
        if session.execute(select(money_categories.c.id).where(and_(money_categories.c.name == name, money_categories.c.category_type == category_type, money_categories.c.parent_id == parent_id))).first():
            continue
        result = session.execute(insert(money_categories).values(name=name, category_type=category_type, parent_id=parent_id, is_system=True))
        if parent_name:
            continue
        existing[name] = int(result.inserted_primary_key[0])
    session.commit()


def list_wallets(session: Session, include_archived: bool = False) -> dict[str, Any]:
    query = select(money_wallets)
    if not include_archived:
        query = query.where(money_wallets.c.archived_at.is_(None))
    rows = session.execute(query.order_by(money_wallets.c.currency, money_wallets.c.name)).mappings().all()
    balances = _wallet_balances(session, [row["id"] for row in rows])
    return {"wallets": [_wallet(dict(row), balances.get(row["id"], Decimal("0"))) for row in rows], "total": len(rows)}


def create_wallet(session: Session, values: dict[str, Any]) -> dict[str, Any]:
    currency = str(values.get("currency", "")).upper()
    if currency not in SUPPORTED_CURRENCIES:
        raise ValueError("currency must be AUD or VND")
    name = str(values.get("name", "")).strip()
    if not name:
        raise ValueError("name must not be blank")
    result = session.execute(insert(money_wallets).values(
        name=name, wallet_type=str(values.get("wallet_type") or "bank"), currency=currency,
        opening_balance=Decimal(str(values.get("opening_balance") or 0)).quantize(MONEY_QUANTUM),
        is_tax_reserve=bool(values.get("is_tax_reserve", False)), include_in_total=bool(values.get("include_in_total", True)),
    ))
    session.commit()
    row = session.execute(select(money_wallets).where(money_wallets.c.id == result.inserted_primary_key[0])).mappings().one()
    return _wallet(dict(row))


def update_wallet(session: Session, wallet_id: int, values: dict[str, Any]) -> dict[str, Any] | None:
    existing = session.execute(select(money_wallets).where(money_wallets.c.id == wallet_id)).mappings().first()
    if not existing:
        return None
    changes = {key: values[key] for key in ("name", "wallet_type", "is_tax_reserve", "include_in_total") if key in values}
    if "currency" in values:
        currency = str(values["currency"]).upper()
        if currency not in SUPPORTED_CURRENCIES or currency != existing["currency"]:
            raise ValueError("wallet currency cannot be changed")
    if "opening_balance" in values:
        changes["opening_balance"] = Decimal(str(values["opening_balance"])).quantize(MONEY_QUANTUM)
    changes["updated_at"] = datetime.now(UTC)
    session.execute(update(money_wallets).where(money_wallets.c.id == wallet_id).values(**changes))
    session.commit()
    row = session.execute(select(money_wallets).where(money_wallets.c.id == wallet_id)).mappings().one()
    return _wallet(dict(row), _wallet_balances(session, [wallet_id]).get(wallet_id, Decimal("0")))


def delete_wallet(session: Session, wallet_id: int) -> bool:
    """Delete an empty wallet while protecting linked financial history."""
    row = session.execute(select(money_wallets).where(money_wallets.c.id == wallet_id)).mappings().first()
    if not row:
        return False
    linked_count = session.execute(
        select(func.count()).select_from(money_transactions).where(
            or_(money_transactions.c.wallet_id == wallet_id, money_transactions.c.to_wallet_id == wallet_id)
        )
    ).scalar_one()
    if linked_count:
        raise ValueError("wallet has linked transactions; delete or move those transactions first")
    session.execute(delete(money_wallets).where(money_wallets.c.id == wallet_id))
    session.commit()
    return True


def list_categories(session: Session, include_archived: bool = False) -> dict[str, Any]:
    query = select(money_categories)
    if not include_archived:
        query = query.where(money_categories.c.archived_at.is_(None))
    rows = [dict(row) for row in session.execute(query.order_by(money_categories.c.category_type, money_categories.c.parent_id, money_categories.c.name)).mappings().all()]
    names = {row["id"]: row["name"] for row in rows}
    return {"categories": [_category(row, names.get(row["parent_id"])) for row in rows], "total": len(rows)}


def create_category(session: Session, values: dict[str, Any]) -> dict[str, Any]:
    category_type = str(values.get("type", "")).lower()
    if category_type not in CATEGORY_TYPES:
        raise ValueError("type must be income or expense")
    name = str(values.get("name", "")).strip()
    if not name:
        raise ValueError("name must not be blank")
    parent_id = values.get("parent_id")
    if parent_id:
        parent = session.execute(select(money_categories).where(money_categories.c.id == parent_id)).mappings().first()
        if not parent:
            raise ValueError("parent category not found")
        if parent["parent_id"] is not None:
            raise ValueError("only one child category level is supported")
        if parent["category_type"] != category_type:
            raise ValueError("parent and child category types must match")
    result = session.execute(insert(money_categories).values(name=name, category_type=category_type, parent_id=parent_id, color=values.get("color"), icon=values.get("icon")))
    session.commit()
    row = session.execute(select(money_categories).where(money_categories.c.id == result.inserted_primary_key[0])).mappings().one()
    return _category(dict(row))


def update_category(session: Session, category_id: int, values: dict[str, Any]) -> dict[str, Any] | None:
    existing = session.execute(
        select(money_categories).where(money_categories.c.id == category_id)
    ).mappings().first()
    if not existing:
        return None

    category_type = str(values.get("type", existing["category_type"])).lower()
    if category_type not in CATEGORY_TYPES:
        raise ValueError("type must be income or expense")
    name = str(values.get("name", existing["name"])).strip()
    if not name:
        raise ValueError("name must not be blank")
    parent_id = values.get("parent_id", existing["parent_id"])
    if parent_id == category_id:
        raise ValueError("category cannot be its own parent")
    if parent_id:
        parent = session.execute(
            select(money_categories).where(
                money_categories.c.id == parent_id,
                money_categories.c.archived_at.is_(None),
            )
        ).mappings().first()
        if not parent:
            raise ValueError("parent category not found")
        if parent["parent_id"] is not None:
            raise ValueError("only one child category level is supported")
        if parent["category_type"] != category_type:
            raise ValueError("parent and child category types must match")

    # A parent with children cannot be converted into a child. This keeps the
    # hierarchy strictly two levels deep.
    child_count = session.execute(
        select(func.count()).select_from(money_categories).where(
            money_categories.c.parent_id == category_id,
            money_categories.c.archived_at.is_(None),
        )
    ).scalar_one()
    if child_count and parent_id is not None:
        raise ValueError("parent category with children cannot become a child")
    if child_count and category_type != existing["category_type"]:
        raise ValueError("parent and child category types must match")

    session.execute(
        update(money_categories)
        .where(money_categories.c.id == category_id)
        .values(
            name=name,
            category_type=category_type,
            parent_id=parent_id,
            color=values.get("color", existing["color"]),
            icon=values.get("icon", existing["icon"]),
            updated_at=datetime.now(UTC),
        )
    )
    session.commit()
    row = session.execute(
        select(money_categories).where(money_categories.c.id == category_id)
    ).mappings().one()
    return _category(dict(row))


def archive_category(session: Session, category_id: int) -> bool:
    row = session.execute(select(money_categories).where(money_categories.c.id == category_id)).mappings().first()
    if not row:
        return False
    if row["is_system"]:
        raise ValueError("system categories cannot be archived")
    child_count = session.execute(
        select(func.count()).select_from(money_categories).where(
            money_categories.c.parent_id == category_id,
            money_categories.c.archived_at.is_(None),
        )
    ).scalar_one()
    if child_count:
        raise ValueError("category has active child categories; delete them first")
    linked_count = session.execute(
        select(func.count()).select_from(money_transactions).where(
            money_transactions.c.category_id == category_id
        )
    ).scalar_one()
    if linked_count:
        raise ValueError("category has linked transactions; edit those transactions first")
    session.execute(update(money_categories).where(money_categories.c.id == category_id).values(archived_at=datetime.now(UTC).isoformat()))
    session.commit()
    return True


def _transaction(row: dict[str, Any], wallet_name: str | None = None, category_name: str | None = None) -> dict[str, Any]:
    return {"id": row["id"], "date": row["transaction_date"], "type": row["transaction_type"], "amount": _money(row["amount"]), "currency": row["currency"], "wallet_id": row["wallet_id"], "wallet_name": wallet_name, "to_wallet_id": row["to_wallet_id"], "category_id": row["category_id"], "category_name": category_name, "merchant": row["merchant"], "note": row["note"], "status": row["status"], "source_type": row["source_type"], "source_id": row["source_id"], "created_at": _iso(row["created_at"]), "updated_at": _iso(row["updated_at"])}


def _validate_transaction(session: Session, values: dict[str, Any], existing: dict[str, Any] | None = None) -> dict[str, Any]:
    merged = {**(existing or {}), **values}
    transaction_type = str(merged.get("type", merged.get("transaction_type", ""))).lower()
    if transaction_type not in TRANSACTION_TYPES:
        raise ValueError("type must be expense, income, transfer or adjustment")
    wallet = session.execute(select(money_wallets).where(money_wallets.c.id == merged.get("wallet_id"))).mappings().first()
    if not wallet:
        raise ValueError("wallet not found")
    currency = str(merged.get("currency") or wallet["currency"]).upper()
    if currency != wallet["currency"]:
        raise ValueError("transaction currency must match wallet currency")
    amount = Decimal(str(merged.get("amount", 0))).quantize(MONEY_QUANTUM)
    if amount < 0:
        raise ValueError("amount must not be negative")
    category_id = merged.get("category_id")
    if category_id:
        category = session.execute(select(money_categories).where(money_categories.c.id == category_id, money_categories.c.archived_at.is_(None))).mappings().first()
        if not category or (transaction_type == "expense" and category["category_type"] != "expense") or (transaction_type == "income" and category["category_type"] != "income"):
            raise ValueError("category does not match transaction type")
    to_wallet_id = merged.get("to_wallet_id")
    if transaction_type == "transfer":
        target = session.execute(select(money_wallets).where(money_wallets.c.id == to_wallet_id)).mappings().first()
        if not target or target["currency"] != currency or target["id"] == wallet["id"]:
            raise ValueError("transfer requires a different wallet with the same currency")
    return {"transaction_date": _date(merged.get("date", merged.get("transaction_date"))), "transaction_type": transaction_type, "amount": amount, "currency": currency, "wallet_id": wallet["id"], "to_wallet_id": to_wallet_id if transaction_type == "transfer" else None, "category_id": category_id if transaction_type != "transfer" else None, "merchant": str(merged.get("merchant") or "").strip() or None, "note": str(merged.get("note") or "").strip() or None, "status": str(merged.get("status") or "cleared"), "source_type": merged.get("source_type"), "source_id": str(merged["source_id"]) if merged.get("source_id") is not None else None}


def list_transactions(session: Session, currency: str | None = None, from_date: str | None = None, to_date: str | None = None, transaction_type: str | None = None) -> dict[str, Any]:
    query = select(money_transactions, money_wallets.c.name.label("wallet_name"), money_categories.c.name.label("category_name")).select_from(money_transactions.join(money_wallets, money_wallets.c.id == money_transactions.c.wallet_id).outerjoin(money_categories, money_categories.c.id == money_transactions.c.category_id))
    if currency:
        query = query.where(money_transactions.c.currency == str(currency).upper())
    if from_date:
        query = query.where(money_transactions.c.transaction_date >= _date(from_date))
    if to_date:
        query = query.where(money_transactions.c.transaction_date <= _date(to_date))
    if transaction_type and transaction_type != "all":
        query = query.where(money_transactions.c.transaction_type == transaction_type)
    rows = session.execute(query.order_by(desc(money_transactions.c.transaction_date), desc(money_transactions.c.id))).mappings().all()
    return {"transactions": [_transaction(dict(row), row["wallet_name"], row["category_name"]) for row in rows], "total": len(rows)}


def create_transaction(session: Session, values: dict[str, Any]) -> dict[str, Any]:
    normalized = _validate_transaction(session, values)
    if normalized["source_type"] and normalized["source_id"]:
        existing = session.execute(select(money_transactions).where(money_transactions.c.source_type == normalized["source_type"], money_transactions.c.source_id == normalized["source_id"])).mappings().first()
        if existing:
            return _transaction(dict(existing))
    result = session.execute(insert(money_transactions).values(**normalized))
    session.commit()
    row = session.execute(select(money_transactions).where(money_transactions.c.id == result.inserted_primary_key[0])).mappings().one()
    return _transaction(dict(row))


def update_transaction(session: Session, transaction_id: int, values: dict[str, Any]) -> dict[str, Any] | None:
    existing = session.execute(select(money_transactions).where(money_transactions.c.id == transaction_id)).mappings().first()
    if not existing:
        return None
    normalized = _validate_transaction(session, values, dict(existing))
    session.execute(update(money_transactions).where(money_transactions.c.id == transaction_id).values(**normalized, updated_at=datetime.now(UTC)))
    session.commit()
    row = session.execute(select(money_transactions).where(money_transactions.c.id == transaction_id)).mappings().one()
    return _transaction(dict(row))


def delete_transaction(session: Session, transaction_id: int) -> bool:
    result = session.execute(delete(money_transactions).where(money_transactions.c.id == transaction_id))
    if not result.rowcount:
        session.rollback()
        return False
    session.commit()
    return True


def _money_overview_from_data(
    wallets: list[dict[str, Any]],
    transactions: list[dict[str, Any]],
    currency: str | None = None,
) -> dict[str, Any]:
    if currency and str(currency).upper() not in SUPPORTED_CURRENCIES:
        raise ValueError("currency must be AUD or VND")
    currency = str(currency).upper() if currency else None
    if currency:
        wallets = [wallet for wallet in wallets if wallet["currency"] == currency]
        transactions = [item for item in transactions if item["currency"] == currency]
    currencies = sorted({wallet["currency"] for wallet in wallets} | {item["currency"] for item in transactions})
    totals = {}
    for code in currencies:
        income = sum(item["amount"] for item in transactions if item["currency"] == code and item["type"] == "income")
        expense = sum(item["amount"] for item in transactions if item["currency"] == code and item["type"] == "expense")
        totals[code] = {"income": round(income, 2), "expense": round(expense, 2), "net": round(income - expense, 2)}
    selected = currency
    values = totals.get(selected, {"income": 0, "expense": 0, "net": 0}) if selected else {"income": None, "expense": None, "net": None}
    return {"currency": selected or "all", "wallets": wallets, **values, "totals": totals, "transaction_count": len(transactions), "balances": {code: round(sum(wallet["balance"] for wallet in wallets if wallet["currency"] == code and wallet["include_in_total"]), 2) for code in sorted({wallet["currency"] for wallet in wallets})}}


def money_overview(session: Session, currency: str | None = None) -> dict[str, Any]:
    wallets = list_wallets(session)["wallets"]
    transactions = list_transactions(session)["transactions"]
    return _money_overview_from_data(wallets, transactions, currency)


def money_dashboard(session: Session, currency: str | None = None) -> dict[str, Any]:
    """Return the Money workspace payload using one database session."""

    wallets = list_wallets(session)
    categories = list_categories(session)
    transactions = list_transactions(session)
    loans = list_loans(session, currency)
    overview = _money_overview_from_data(wallets["wallets"], transactions["transactions"], currency)
    return {"overview": overview, "wallets": wallets, "categories": categories, "transactions": transactions, "loans": loans}


def create_cleaning_payment_transaction(session: Session, payment_id: int, wallet_id: int, category_id: int | None = None) -> dict[str, Any]:
    payment = session.execute(select(weekly_payments).where(weekly_payments.c.id == payment_id)).mappings().first()
    if not payment:
        raise ValueError("weekly payment not found")
    if category_id is None:
        category = session.execute(select(money_categories).where(money_categories.c.name == "Cleaning", money_categories.c.category_type == "income")).mappings().first()
        category_id = category["id"] if category else None
    return create_transaction(session, {"date": payment["paid_at"], "type": "income", "amount": payment["received_amount"], "wallet_id": wallet_id, "category_id": category_id, "merchant": "Cleaning", "note": payment["note"], "source_type": "cleaning_weekly_payment", "source_id": payment_id})


def _loan_date(value: str | None, field: str = "date", required: bool = True) -> str | None:
    if value in (None, ""):
        if required:
            raise ValueError(f"{field} is required")
        return None
    return _date(value)


def _loan_payment_totals(session: Session, loan_id: int) -> tuple[Decimal, Decimal]:
    row = session.execute(select(func.coalesce(func.sum(money_loan_payments.c.principal_amount), 0).label("principal"), func.coalesce(func.sum(money_loan_payments.c.interest_amount), 0).label("interest")).where(money_loan_payments.c.loan_id == loan_id)).mappings().one()
    return Decimal(str(row["principal"] or 0)), Decimal(str(row["interest"] or 0))


def _loan(row: dict[str, Any], principal_paid: Decimal = Decimal("0"), interest_paid: Decimal = Decimal("0"), payments: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    principal = Decimal(str(row["principal_amount"] or 0))
    return {
        "id": row["id"], "direction": row["direction"], "counterparty": row["counterparty"],
        "principal_amount": _money(principal), "currency": row["currency"], "start_date": row["start_date"],
        "due_date": row["due_date"], "interest_rate": float(row["interest_rate"]) if row["interest_rate"] is not None else None,
        "note": row["note"], "status": row["status"], "principal_paid": _money(principal_paid),
        "principal_outstanding": _money(max(principal - principal_paid, Decimal("0"))), "interest_paid": _money(interest_paid),
        "initial_transaction_id": row["initial_transaction_id"], "payments": payments or [],
        "created_at": _iso(row["created_at"]), "updated_at": _iso(row["updated_at"]),
    }


def list_loans(session: Session, currency: str | None = None) -> dict[str, Any]:
    if currency and str(currency).upper() not in SUPPORTED_CURRENCIES:
        raise ValueError("currency must be AUD or VND")
    query = select(money_loans)
    if currency:
        query = query.where(money_loans.c.currency == str(currency).upper())
    rows = session.execute(query.order_by(desc(money_loans.c.start_date), desc(money_loans.c.id))).mappings().all()
    result = []
    for row in rows:
        loan_row = dict(row)
        if loan_row["status"] == "active" and loan_row["due_date"] and loan_row["due_date"] < datetime.now(UTC).date().isoformat():
            loan_row["status"] = "overdue"
        principal_paid, interest_paid = _loan_payment_totals(session, row["id"])
        payment_rows = session.execute(select(money_loan_payments, money_wallets.c.name.label("wallet_name")).select_from(money_loan_payments.join(money_wallets, money_wallets.c.id == money_loan_payments.c.wallet_id)).where(money_loan_payments.c.loan_id == row["id"]).order_by(desc(money_loan_payments.c.payment_date), desc(money_loan_payments.c.id))).mappings().all()
        payments = [{"id": item["id"], "date": item["payment_date"], "principal_amount": _money(item["principal_amount"]), "interest_amount": _money(item["interest_amount"]), "total_amount": _money(Decimal(str(item["principal_amount"] or 0)) + Decimal(str(item["interest_amount"] or 0))), "wallet_id": item["wallet_id"], "wallet_name": item["wallet_name"], "transaction_id": item["transaction_id"], "note": item["note"]} for item in payment_rows]
        result.append(_loan(loan_row, principal_paid, interest_paid, payments))
    totals = {code: {"receivable": 0, "payable": 0} for code in SUPPORTED_CURRENCIES}
    for item in result:
        totals[item["currency"]][item["direction"]] += item["principal_outstanding"]
    return {"loans": result, "total": len(result), "totals": totals}


def create_loan(session: Session, values: dict[str, Any]) -> dict[str, Any]:
    direction = str(values.get("direction", "")).lower()
    if direction not in LOAN_DIRECTIONS:
        raise ValueError("direction must be receivable or payable")
    counterparty = str(values.get("counterparty") or "").strip()
    if not counterparty:
        raise ValueError("counterparty must not be blank")
    currency = str(values.get("currency", "")).upper()
    if currency not in SUPPORTED_CURRENCIES:
        raise ValueError("currency must be AUD or VND")
    principal = Decimal(str(values.get("principal_amount", 0))).quantize(MONEY_QUANTUM)
    if principal <= 0:
        raise ValueError("principal_amount must be greater than zero")
    start_date = _loan_date(values.get("start_date"), "start_date")
    due_date = _loan_date(values.get("due_date"), "due_date", False)
    if due_date and due_date < start_date:
        raise ValueError("due_date must not be before start_date")
    wallet = session.execute(select(money_wallets).where(money_wallets.c.id == values.get("wallet_id"), money_wallets.c.currency == currency)).mappings().first()
    if not wallet:
        raise ValueError("wallet not found or currency does not match")
    result = session.execute(insert(money_loans).values(direction=direction, counterparty=counterparty, principal_amount=principal, currency=currency, start_date=start_date, due_date=due_date, interest_rate=values.get("interest_rate"), note=str(values.get("note") or "").strip() or None, status="active"))
    loan_id = int(result.inserted_primary_key[0])
    transaction = create_transaction(session, {"date": start_date, "type": "expense" if direction == "receivable" else "income", "amount": principal, "wallet_id": wallet["id"], "merchant": counterparty, "note": f"Khoản {'cho vay' if direction == 'receivable' else 'đi vay'} #{loan_id}", "source_type": "money_loan_initial", "source_id": loan_id})
    session.execute(update(money_loans).where(money_loans.c.id == loan_id).values(initial_transaction_id=transaction["id"], updated_at=datetime.now(UTC)))
    session.commit()
    return next(item for item in list_loans(session, currency)["loans"] if item["id"] == loan_id)


def create_loan_payment(session: Session, loan_id: int, values: dict[str, Any]) -> dict[str, Any]:
    loan = session.execute(select(money_loans).where(money_loans.c.id == loan_id)).mappings().first()
    if not loan:
        raise ValueError("loan not found")
    if loan["status"] in {"settled", "cancelled"}:
        raise ValueError("loan is not open for payments")
    payment_date = _loan_date(values.get("date"), "date")
    principal = Decimal(str(values.get("principal_amount", 0))).quantize(MONEY_QUANTUM)
    interest = Decimal(str(values.get("interest_amount", 0))).quantize(MONEY_QUANTUM)
    if principal < 0 or interest < 0 or (principal + interest) <= 0:
        raise ValueError("payment must include a positive principal or interest amount")
    paid, _ = _loan_payment_totals(session, loan_id)
    if paid + principal > Decimal(str(loan["principal_amount"] or 0)):
        raise ValueError("principal payment exceeds outstanding principal")
    wallet = session.execute(select(money_wallets).where(money_wallets.c.id == values.get("wallet_id"), money_wallets.c.currency == loan["currency"])).mappings().first()
    if not wallet:
        raise ValueError("wallet not found or currency does not match")
    payment_result = session.execute(insert(money_loan_payments).values(loan_id=loan_id, payment_date=payment_date, principal_amount=principal, interest_amount=interest, wallet_id=wallet["id"], note=str(values.get("note") or "").strip() or None))
    payment_id = int(payment_result.inserted_primary_key[0])
    total = principal + interest
    transaction = create_transaction(session, {"date": payment_date, "type": "income" if loan["direction"] == "receivable" else "expense", "amount": total, "wallet_id": wallet["id"], "merchant": loan["counterparty"], "note": f"Trả {'khoản cho vay' if loan['direction'] == 'receivable' else 'khoản đi vay'} #{loan_id} · Gốc {_money(principal)} · Lãi {_money(interest)}", "source_type": "money_loan_payment", "source_id": payment_id})
    session.execute(update(money_loan_payments).where(money_loan_payments.c.id == payment_id).values(transaction_id=transaction["id"]))
    if paid + principal == Decimal(str(loan["principal_amount"] or 0)):
        session.execute(update(money_loans).where(money_loans.c.id == loan_id).values(status="settled", updated_at=datetime.now(UTC)))
    session.commit()
    return next(item for item in list_loans(session, loan["currency"])["loans"] if item["id"] == loan_id)
