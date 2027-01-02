import hashlib
import os
import time
from typing import Literal
from typing import Annotated, Any

from fastapi import Depends, FastAPI, HTTPException, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.admin_auth import (
    authenticate_admin_user,
    create_access_token,
    ensure_bootstrap_admin_user,
    verify_access_token,
)
from app.blog_repository import (
    blog_slug_exists,
    count_admin_posts,
    create_blog_post,
    delete_blog_post,
    get_published_post,
    list_admin_posts,
    list_published_posts,
    seed_default_blog_posts,
    update_blog_post,
)
from app.auth import (
    bearer_scheme,
    get_admin_actor,
    require_admin_token,
    require_stock_read_token,
    require_stock_write_token,
)
from app.database import initialize_database
from app.lead_repository import (
    VALID_LEAD_CHANNELS,
    VALID_LEAD_STATUSES,
    VALID_JOB_STAGES,
    count_leads,
    create_lead_activity,
    create_lead,
    list_lead_activities,
    list_leads,
    update_lead,
)
from app.money_repository import (
    archive_category,
    delete_wallet,
    create_category,
    create_cleaning_payment_transaction,
    create_transaction,
    create_wallet,
    delete_transaction,
    list_categories,
    list_transactions,
    list_wallets,
    money_dashboard,
    money_overview,
    list_loans,
    create_loan,
    create_loan_payment,
    seed_default_categories,
    update_category,
    update_transaction,
    update_wallet,
)
from app.portfolio_content_repository import (
    get_portfolio_content,
    seed_default_portfolio_content,
    sync_default_portfolio_projects,
    update_portfolio_content,
)
from app.people_repository import (
    archive_people_field,
    archive_person,
    create_people_field,
    create_person,
    create_person_link,
    get_person,
    list_people,
    list_people_fields,
    update_person,
)
from app.project_company_repository import (
    archive_entity, archive_entity_field, create_company, create_entity_field,
    create_project, get_company, get_project, list_companies, list_entity_fields,
    list_projects, update_company, update_project,
)
from app.shift_repository import (
    create_shift,
    delete_shift,
    delete_weekly_payment,
    list_weekly_payments,
    list_shifts,
    upsert_weekly_payment,
    update_shift,
)
from app.food_repository import create_ingredient, create_recipe, delete_recipe, list_food, update_ingredient, update_recipe
from app.task_repository import (
    archive_custom_field,
    archive_task,
    create_checklist_item,
    create_custom_field,
    create_task,
    delete_checklist_item,
    list_custom_fields,
    list_tasks,
    update_checklist_item,
    update_custom_field,
    update_task,
)
from app.sqlalchemy_database import get_session
from app.stocks_repository import (
    create_analysis_lesson,
    create_analysis_review,
    create_holding,
    create_trade,
    create_watchlist_item,
    delete_journal,
    delete_holding,
    delete_trade,
    delete_watchlist_item,
    get_analysis_history,
    get_journals,
    get_portfolio,
    get_stock_audit_logs,
    holding_exists,
    journal_exists,
    upsert_journal,
    update_trade,
    update_holding,
    watchlist_exists,
)


TargetPrice = Annotated[int, Field(ge=0)]
VALID_TRADE_TYPES = {"BUY", "MUA", "SELL", "BAN", "BÁN", "ADJUSTMENT"}


class HoldingCreate(BaseModel):
    """Validated payload for creating a portfolio holding."""

    ticker: str = Field(min_length=1, max_length=12)
    quantity: int = Field(gt=0)
    avg_cost: int = Field(ge=0)
    entry_date: str = Field(min_length=1)
    stop_loss: int | None = Field(default=None, ge=0)
    status: str = Field(min_length=1, max_length=40)
    note: str | None = None
    targets: list[TargetPrice] = Field(default_factory=list)


class HoldingUpdate(BaseModel):
    """Partial validated payload for updating a portfolio holding."""

    quantity: int | None = Field(default=None, gt=0)
    avg_cost: int | None = Field(default=None, ge=0)
    entry_date: str | None = Field(default=None, min_length=1)
    stop_loss: int | None = Field(default=None, ge=0)
    status: str | None = Field(default=None, min_length=1, max_length=40)
    note: str | None = None
    targets: list[TargetPrice] | None = None


class WatchlistCreate(BaseModel):
    """Validated payload for adding a watched ticker."""

    ticker: str = Field(min_length=1, max_length=12)


class JournalUpsert(BaseModel):
    """Validated payload for creating or updating a journal."""

    ticker: str = Field(min_length=1, max_length=12)
    buffett: str | None = ""
    bull: list[str] = Field(default_factory=list)
    bear: list[str] = Field(default_factory=list)


class JournalUpdate(BaseModel):
    """Partial validated payload for updating a journal."""

    buffett: str | None = None
    bull: list[str] | None = None
    bear: list[str] | None = None


class TradeCreate(BaseModel):
    """Validated payload for creating a journal trade."""

    ticker: str = Field(min_length=1, max_length=12)
    date: str = Field(min_length=1)
    type: str = Field(min_length=1, max_length=20)
    quantity: int = Field(gt=0)
    price: int = Field(ge=0)
    stop_loss: int | None = Field(default=None, ge=0)
    pnl: str | None = None
    note: str | None = None


class TradeUpdate(BaseModel):
    """Partial validated payload for updating a journal trade."""

    date: str | None = Field(default=None, min_length=1)
    type: str | None = Field(default=None, min_length=1, max_length=20)
    quantity: int | None = Field(default=None, gt=0)
    price: int | None = Field(default=None, ge=0)
    stop_loss: int | None = Field(default=None, ge=0)
    pnl: str | None = None
    note: str | None = None


class AnalysisReviewCreate(BaseModel):
    """Validated payload for storing an analysis review."""

    ticker: str = Field(min_length=1, max_length=12)
    prior_report_path: str = Field(min_length=1)
    review_timestamp: str = Field(min_length=1)
    evaluation_window: str | None = None
    prior_strategy_mode: str | None = None
    prior_recommendation: str | None = None
    prior_levels: str | None = None
    trigger_result: str | None = None
    stop_target_order: str | None = None
    return_mfe_mae: str | None = None
    relative_return: str | None = None
    outcome_class: Literal["CORRECT", "PARTIAL", "WRONG", "UNRESOLVED"]
    process_grade: Literal["GOOD", "MIXED", "POOR", "N/A"]
    correct_items: str | None = None
    gaps: str | None = None
    error_tags: list[str] = Field(default_factory=list)
    explanation: str | None = None
    ticker_lesson: str | None = None
    next_analysis_change: str | None = None
    shared_lesson_candidate: str | None = None
    payload: dict[str, Any] = Field(default_factory=dict)
    idempotency_key: str = Field(min_length=8, max_length=160)


class AnalysisLessonCreate(BaseModel):
    """Validated payload for storing a ticker or shared analysis lesson."""

    scope: Literal["ticker", "shared"]
    ticker: str | None = Field(default=None, max_length=12)
    status: Literal["candidate", "validated", "rejected"] = "candidate"
    severity: Literal["low", "medium", "high"] = "medium"
    lesson: str = Field(min_length=1)
    evidence_count: int = Field(default=1, ge=1)
    evidence: list[dict[str, Any]] = Field(default_factory=list)
    idempotency_key: str = Field(min_length=8, max_length=160)


class BlogPostCreate(BaseModel):
    """Validated payload for creating a database-backed blog post."""

    slug: str = Field(min_length=1, max_length=120)
    title: str = Field(min_length=1, max_length=180)
    summary: str = Field(min_length=1, max_length=600)
    cover_image_url: str | None = Field(default=None, max_length=1000)
    cover_image_alt: str | None = Field(default=None, max_length=220)
    content: str = Field(min_length=1)
    category: str = Field(min_length=1, max_length=80)
    tags: list[str] = Field(default_factory=list)
    status: Literal["draft", "published"] = "draft"
    published_at: str | None = None


class BlogPostUpdate(BaseModel):
    """Partial validated payload for updating a database-backed blog post."""

    slug: str | None = Field(default=None, min_length=1, max_length=120)
    title: str | None = Field(default=None, min_length=1, max_length=180)
    summary: str | None = Field(default=None, min_length=1, max_length=600)
    cover_image_url: str | None = Field(default=None, max_length=1000)
    cover_image_alt: str | None = Field(default=None, max_length=220)
    content: str | None = Field(default=None, min_length=1)
    category: str | None = Field(default=None, min_length=1, max_length=80)
    tags: list[str] | None = None
    status: Literal["draft", "published"] | None = None
    published_at: str | None = None


class CloudinaryUploadSignatureRequest(BaseModel):
    """Optional metadata for a signed Cloudinary browser upload."""

    folder: str | None = Field(default=None, max_length=220)


class AdminLoginRequest(BaseModel):
    """Credentials for Admin Console login."""

    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=1024)


class PortfolioSkill(BaseModel):
    """Editable skill shown on the public portfolio."""

    name: str = Field(min_length=1, max_length=80)
    level: int = Field(ge=0, le=100)


class PortfolioOffer(BaseModel):
    """Editable product-studio offer shown on the public portfolio."""

    kicker: str = Field(min_length=1, max_length=40)
    title: str = Field(min_length=1, max_length=120)
    description: str = Field(min_length=1, max_length=500)


PortfolioProjectCategory = Literal[
    "frontend",
    "tool",
    "backend",
    "full-stack",
    "automation",
]


class PortfolioProject(BaseModel):
    """Editable selected-work card shown on the public portfolio."""

    id: int = Field(ge=1)
    number: str = Field(min_length=1, max_length=12)
    name: str = Field(min_length=1, max_length=120)
    audience: str = Field(min_length=1, max_length=160)
    desc: str = Field(min_length=1, max_length=700)
    outcome: str = Field(min_length=1, max_length=700)
    tech: list[str] = Field(default_factory=list)
    category: PortfolioProjectCategory = "tool"
    link: str = Field(min_length=1, max_length=300)
    demoLink: str | None = Field(default=None, max_length=300)
    github: str | None = Field(default=None, max_length=300)
    date: str = Field(min_length=1, max_length=80)
    visual: str = Field(min_length=1, max_length=40)
    linkLabel: str = Field(min_length=1, max_length=80)
    demoLabel: str | None = Field(default=None, max_length=80)


class PortfolioContentPayload(BaseModel):
    """Editable content for the public personal-site portfolio."""

    hero_eyebrow: str = Field(min_length=1, max_length=120)
    hero_title: str = Field(min_length=1, max_length=220)
    hero_intro: str = Field(min_length=1, max_length=1000)
    hero_location: str = Field(min_length=1, max_length=120)
    hero_experience: str = Field(min_length=1, max_length=120)
    about_title: str = Field(min_length=1, max_length=220)
    about_body: list[str] = Field(min_length=1, max_length=6)
    github_url: str = Field(min_length=1, max_length=300)
    studio_title: str = Field(min_length=1, max_length=220)
    studio_intro: str = Field(min_length=1, max_length=1000)
    offers: list[PortfolioOffer] = Field(min_length=1, max_length=6)
    contact_title: str = Field(min_length=1, max_length=220)
    contact_intro: str = Field(min_length=1, max_length=1000)
    contact_email: str = Field(min_length=3, max_length=254)
    skills: list[PortfolioSkill] = Field(min_length=1, max_length=12)
    projects: list[PortfolioProject] = Field(min_length=1, max_length=12)


class LeadCreate(BaseModel):
    """Validated public payload for a service-business inquiry."""

    source: str = Field(min_length=1, max_length=80)
    business_name: str = Field(min_length=1, max_length=160)
    customer_name: str = Field(min_length=1, max_length=160)
    email: str = Field(min_length=3, max_length=254)
    preferred_date: str = Field(min_length=1, max_length=20)
    package_name: str = Field(min_length=1, max_length=160)
    message: str = Field(min_length=1, max_length=2000)


class AdminLeadCreate(BaseModel):
    """Manual lead entry for phone, email, and direct-message channels."""

    source: str = Field(min_length=1, max_length=80)
    channel: Literal["form", "phone", "email", "zalo", "facebook", "instagram", "referral"] = "phone"
    business_name: str = Field(min_length=1, max_length=160)
    customer_name: str = Field(min_length=1, max_length=160)
    email: str | None = Field(default=None, max_length=254)
    phone: str | None = Field(default=None, max_length=40)
    preferred_date: str | None = Field(default=None, max_length=20)
    follow_up_at: str | None = Field(default=None, max_length=20)
    package_name: str = Field(min_length=1, max_length=160)
    message: str = Field(min_length=1, max_length=2000)


class LeadUpdate(BaseModel):
    """Admin-owned lead workflow fields."""

    status: Literal["new", "contacted", "proposal_sent", "booked", "closed"] | None = None
    admin_note: str | None = Field(default=None, max_length=2000)
    follow_up_at: str | None = Field(default=None, max_length=20)
    job_stage: Literal["awaiting_files", "editing", "review", "revision", "delivered", "paid"] | None = None
    quoted_amount: int | None = Field(default=None, ge=0)
    quote_currency: Literal["VND", "AUD", "USD"] | None = None
    deadline_at: str | None = Field(default=None, max_length=20)
    file_url: str | None = Field(default=None, max_length=500)
    delivery_url: str | None = Field(default=None, max_length=500)
    revision_count: int | None = Field(default=None, ge=0)
    paid_at: str | None = Field(default=None, max_length=20)


class LeadActivityCreate(BaseModel):
    """One timeline activity for a lead."""

    activity_type: str = Field(default="note", min_length=1, max_length=40)
    note: str = Field(min_length=1, max_length=2000)


class CleaningShiftCreate(BaseModel):
    """Validated payload for one cleaning work shift."""

    date: str = Field(min_length=10, max_length=10)
    start: str = Field(min_length=5, max_length=5)
    end: str = Field(min_length=5, max_length=5)
    break_min: int = Field(default=0, ge=0, le=1440)
    address: str = Field(min_length=1, max_length=240)
    rate: float = Field(ge=0, le=10000)
    note: str | None = Field(default=None, max_length=2000)


class CleaningShiftUpdate(BaseModel):
    """Partial update payload for one cleaning work shift."""

    date: str | None = Field(default=None, min_length=10, max_length=10)
    start: str | None = Field(default=None, min_length=5, max_length=5)
    end: str | None = Field(default=None, min_length=5, max_length=5)
    break_min: int | None = Field(default=None, ge=0, le=1440)
    address: str | None = Field(default=None, min_length=1, max_length=240)
    rate: float | None = Field(default=None, ge=0, le=10000)
    note: str | None = Field(default=None, max_length=2000)


class WeeklyPaymentUpsert(BaseModel):
    """Payment received for one Monday-to-Sunday work week."""

    received_amount: float = Field(ge=0, le=1000000)
    paid_at: str = Field(min_length=10, max_length=10)
    payment_method: str | None = Field(default=None, max_length=40)
    note: str | None = Field(default=None, max_length=2000)


class MoneyWalletCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    wallet_type: str = Field(default="bank", min_length=1, max_length=40)
    currency: Literal["AUD", "VND"]
    opening_balance: float = Field(default=0, ge=0, le=1000000000000)
    is_tax_reserve: bool = False
    include_in_total: bool = True


class MoneyWalletUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    wallet_type: str | None = Field(default=None, min_length=1, max_length=40)
    currency: Literal["AUD", "VND"] | None = None
    opening_balance: float | None = Field(default=None, ge=0, le=1000000000000)
    is_tax_reserve: bool | None = None
    include_in_total: bool | None = None


class MoneyCategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    type: Literal["income", "expense"]
    parent_id: int | None = None
    color: str | None = Field(default=None, max_length=20)
    icon: str | None = Field(default=None, max_length=40)


class MoneyCategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    type: Literal["income", "expense"] | None = None
    parent_id: int | None = None
    color: str | None = Field(default=None, max_length=20)
    icon: str | None = Field(default=None, max_length=40)


class MoneyTransactionCreate(BaseModel):
    date: str = Field(min_length=10, max_length=10)
    type: Literal["expense", "income", "transfer", "adjustment"]
    amount: float = Field(ge=0, le=1000000000000)
    wallet_id: int
    currency: Literal["AUD", "VND"] | None = None
    to_wallet_id: int | None = None
    category_id: int | None = None
    merchant: str | None = Field(default=None, max_length=160)
    note: str | None = Field(default=None, max_length=2000)
    status: Literal["planned", "cleared", "reconciled"] = "cleared"


class MoneyTransactionUpdate(BaseModel):
    date: str | None = Field(default=None, min_length=10, max_length=10)
    type: Literal["expense", "income", "transfer", "adjustment"] | None = None
    amount: float | None = Field(default=None, ge=0, le=1000000000000)
    wallet_id: int | None = None
    currency: Literal["AUD", "VND"] | None = None
    to_wallet_id: int | None = None
    category_id: int | None = None
    merchant: str | None = Field(default=None, max_length=160)
    note: str | None = Field(default=None, max_length=2000)
    status: Literal["planned", "cleared", "reconciled"] | None = None


class MoneyLoanCreate(BaseModel):
    direction: Literal["receivable", "payable"]
    counterparty: str = Field(min_length=1, max_length=160)
    principal_amount: float = Field(gt=0, le=1000000000000)
    currency: Literal["AUD", "VND"]
    start_date: str = Field(min_length=10, max_length=10)
    due_date: str | None = Field(default=None, min_length=10, max_length=10)
    interest_rate: float | None = Field(default=None, ge=0, le=1000)
    wallet_id: int
    note: str | None = Field(default=None, max_length=2000)


class MoneyLoanPaymentCreate(BaseModel):
    date: str = Field(min_length=10, max_length=10)
    principal_amount: float = Field(default=0, ge=0, le=1000000000000)
    interest_amount: float = Field(default=0, ge=0, le=1000000000000)
    wallet_id: int
    note: str | None = Field(default=None, max_length=2000)


class CleaningPaymentTransactionCreate(BaseModel):
    wallet_id: int
    category_id: int | None = None


class TaskCreate(BaseModel):
    """One daily task with stable core fields and optional dynamic values."""

    title: str = Field(min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=10000)
    status: Literal["inbox", "planned", "in_progress", "blocked", "waiting", "done", "cancelled"] = "inbox"
    priority: Literal["urgent", "high", "medium", "low", "none"] = "medium"
    project: str | None = Field(default=None, max_length=120)
    project_id: int | None = Field(default=None, ge=1)
    owner: str | None = Field(default=None, max_length=160)
    owner_person_id: int | None = Field(default=None, ge=1)
    member_person_ids: list[int] = Field(default_factory=list, max_length=50)
    planned_date: str | None = Field(default=None, max_length=10)
    planned_start_at: str | None = Field(default=None, max_length=35)
    due_at: str | None = Field(default=None, max_length=35)
    completed_at: str | None = Field(default=None, max_length=35)
    estimated_minutes: int | None = Field(default=None, ge=0, le=1000000)
    actual_minutes: int | None = Field(default=None, ge=0, le=1000000)
    progress_percent: int = Field(default=0, ge=0, le=100)
    recurrence_rule: str | None = Field(default=None, max_length=240)
    parent_task_id: int | None = None
    blocked_reason: str | None = Field(default=None, max_length=2000)
    tags: list[str] = Field(default_factory=list, max_length=30)
    sort_order: int = 0
    custom_values: dict[str, Any] = Field(default_factory=dict)


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=10000)
    status: Literal["inbox", "planned", "in_progress", "blocked", "waiting", "done", "cancelled"] | None = None
    priority: Literal["urgent", "high", "medium", "low", "none"] | None = None
    project: str | None = Field(default=None, max_length=120)
    project_id: int | None = Field(default=None, ge=1)
    owner: str | None = Field(default=None, max_length=160)
    owner_person_id: int | None = Field(default=None, ge=1)
    member_person_ids: list[int] | None = Field(default=None, max_length=50)
    planned_date: str | None = Field(default=None, max_length=10)
    planned_start_at: str | None = Field(default=None, max_length=35)
    due_at: str | None = Field(default=None, max_length=35)
    completed_at: str | None = Field(default=None, max_length=35)
    estimated_minutes: int | None = Field(default=None, ge=0, le=1000000)
    actual_minutes: int | None = Field(default=None, ge=0, le=1000000)
    progress_percent: int | None = Field(default=None, ge=0, le=100)
    recurrence_rule: str | None = Field(default=None, max_length=240)
    parent_task_id: int | None = None
    blocked_reason: str | None = Field(default=None, max_length=2000)
    tags: list[str] | None = Field(default=None, max_length=30)
    sort_order: int | None = None
    custom_values: dict[str, Any] | None = None


class TaskCustomFieldCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    field_key: str | None = Field(default=None, max_length=80)
    field_type: Literal["text", "number", "date", "datetime", "checkbox", "select", "multi_select", "person", "currency", "url"] = "text"
    config: dict[str, Any] = Field(default_factory=dict)
    is_required: bool = False
    position: int = 0


class TaskCustomFieldUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    field_type: Literal["text", "number", "date", "datetime", "checkbox", "select", "multi_select", "person", "currency", "url"] | None = None
    config: dict[str, Any] | None = None
    is_required: bool | None = None
    position: int | None = None


class TaskChecklistCreate(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    position: int = 0


class TaskChecklistUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=240)
    is_done: bool | None = None
    position: int | None = None


class PersonCreate(BaseModel):
    full_name: str = Field(min_length=1, max_length=200)
    preferred_name: str | None = Field(default=None, max_length=120)
    first_name: str | None = Field(default=None, max_length=100)
    last_name: str | None = Field(default=None, max_length=100)
    email: str | None = Field(default=None, max_length=254)
    phone: str | None = Field(default=None, max_length=50)
    birthday: str | None = Field(default=None, max_length=10)
    birthday_lunar: str | None = Field(default=None, max_length=10)
    anniversary_date: str | None = Field(default=None, max_length=10)
    anniversary_lunar: str | None = Field(default=None, max_length=10)
    death_date: str | None = Field(default=None, max_length=10)
    death_lunar: str | None = Field(default=None, max_length=10)
    date_reminders_enabled: bool = True
    pronouns: str | None = Field(default=None, max_length=60)
    relationship: str | None = Field(default=None, max_length=100)
    organization: str | None = Field(default=None, max_length=160)
    job_title: str | None = Field(default=None, max_length=160)
    address: str | None = Field(default=None, max_length=2000)
    avatar_url: str | None = Field(default=None, max_length=1000)
    website_url: str | None = Field(default=None, max_length=1000)
    notes: str | None = Field(default=None, max_length=10000)
    page_content: list[dict[str, Any]] = Field(default_factory=list, max_length=100)
    tags: list[str] = Field(default_factory=list, max_length=50)
    custom_values: dict[str, Any] = Field(default_factory=dict)


class PersonUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=200)
    preferred_name: str | None = Field(default=None, max_length=120)
    first_name: str | None = Field(default=None, max_length=100)
    last_name: str | None = Field(default=None, max_length=100)
    email: str | None = Field(default=None, max_length=254)
    phone: str | None = Field(default=None, max_length=50)
    birthday: str | None = Field(default=None, max_length=10)
    birthday_lunar: str | None = Field(default=None, max_length=10)
    anniversary_date: str | None = Field(default=None, max_length=10)
    anniversary_lunar: str | None = Field(default=None, max_length=10)
    death_date: str | None = Field(default=None, max_length=10)
    death_lunar: str | None = Field(default=None, max_length=10)
    date_reminders_enabled: bool | None = None
    pronouns: str | None = Field(default=None, max_length=60)
    relationship: str | None = Field(default=None, max_length=100)
    organization: str | None = Field(default=None, max_length=160)
    job_title: str | None = Field(default=None, max_length=160)
    address: str | None = Field(default=None, max_length=2000)
    avatar_url: str | None = Field(default=None, max_length=1000)
    website_url: str | None = Field(default=None, max_length=1000)
    notes: str | None = Field(default=None, max_length=10000)
    page_content: list[dict[str, Any]] | None = Field(default=None, max_length=100)
    tags: list[str] | None = Field(default=None, max_length=50)
    custom_values: dict[str, Any] | None = None


class PersonEntityLinkCreate(BaseModel):
    entity_type: str = Field(min_length=1, max_length=50)
    entity_id: int = Field(ge=1)
    relationship: str = Field(min_length=1, max_length=80)
    metadata: dict[str, Any] = Field(default_factory=dict)


class EntityMember(BaseModel):
    person_id: int = Field(ge=1)
    role: str = Field(default="member", min_length=1, max_length=160)
    department: str | None = Field(default=None, max_length=160)
    is_primary: bool = False
    start_date: str | None = Field(default=None, max_length=10)
    end_date: str | None = Field(default=None, max_length=10)


class CompanyCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    legal_name: str | None = Field(default=None, max_length=240)
    company_type: str | None = Field(default=None, max_length=80)
    industry: str | None = Field(default=None, max_length=160)
    status: Literal["prospect", "active", "inactive", "former"] = "active"
    website_url: str | None = Field(default=None, max_length=1000)
    email: str | None = Field(default=None, max_length=254)
    phone: str | None = Field(default=None, max_length=50)
    tax_id: str | None = Field(default=None, max_length=100)
    registration_number: str | None = Field(default=None, max_length=100)
    country: str | None = Field(default=None, max_length=100)
    address: str | None = Field(default=None, max_length=2000)
    employee_count: int | None = Field(default=None, ge=0)
    description: str | None = Field(default=None, max_length=10000)
    notes: str | None = Field(default=None, max_length=10000)
    tags: list[str] = Field(default_factory=list, max_length=50)
    people: list[EntityMember] = Field(default_factory=list)
    custom_values: dict[str, Any] = Field(default_factory=dict)


class CompanyUpdate(CompanyCreate):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    status: Literal["prospect", "active", "inactive", "former"] | None = None
    tags: list[str] | None = None
    people: list[EntityMember] | None = None
    custom_values: dict[str, Any] | None = None


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=240)
    code: str | None = Field(default=None, max_length=80)
    description: str | None = Field(default=None, max_length=10000)
    status: Literal["idea", "planned", "active", "on_hold", "completed", "cancelled"] = "planned"
    priority: Literal["urgent", "high", "medium", "low", "none"] = "medium"
    company_id: int | None = Field(default=None, ge=1)
    owner_person_id: int | None = Field(default=None, ge=1)
    start_date: str | None = Field(default=None, max_length=10)
    due_date: str | None = Field(default=None, max_length=10)
    completed_at: str | None = Field(default=None, max_length=35)
    budget_amount: float | None = Field(default=None, ge=0)
    budget_currency: str = Field(default="AUD", min_length=3, max_length=3)
    progress_percent: int = Field(default=0, ge=0, le=100)
    repository_url: str | None = Field(default=None, max_length=1000)
    document_url: str | None = Field(default=None, max_length=1000)
    notes: str | None = Field(default=None, max_length=10000)
    tags: list[str] = Field(default_factory=list, max_length=50)
    people: list[EntityMember] = Field(default_factory=list)
    custom_values: dict[str, Any] = Field(default_factory=dict)


class ProjectUpdate(ProjectCreate):
    name: str | None = Field(default=None, min_length=1, max_length=240)
    status: Literal["idea", "planned", "active", "on_hold", "completed", "cancelled"] | None = None
    priority: Literal["urgent", "high", "medium", "low", "none"] | None = None
    budget_currency: str | None = Field(default=None, min_length=3, max_length=3)
    progress_percent: int | None = Field(default=None, ge=0, le=100)
    tags: list[str] | None = None
    people: list[EntityMember] | None = None
    custom_values: dict[str, Any] | None = None


class FoodIngredientCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    category: str | None = Field(default=None, max_length=80)
    unit: str = Field(default="g", max_length=20)
    calories_per_100g: float = Field(default=0, ge=0)
    protein_per_100g: float = Field(default=0, ge=0)
    carbs_per_100g: float = Field(default=0, ge=0)
    fat_per_100g: float = Field(default=0, ge=0)
    notes: str | None = Field(default=None, max_length=2000)


class FoodIngredientUpdate(FoodIngredientCreate):
    name: str | None = Field(default=None, min_length=1, max_length=160)


class FoodRecipeIngredient(BaseModel):
    ingredient_id: int = Field(ge=1)
    quantity: float = Field(gt=0)
    unit: str = Field(default="g", max_length=20)
    is_optional: bool = False
    note: str | None = Field(default=None, max_length=240)


class FoodRecipeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    image_url: str | None = Field(default=None, max_length=1000)
    description: str | None = Field(default=None, max_length=3000)
    cuisine: str | None = Field(default=None, max_length=80)
    meal_type: str | None = Field(default=None, max_length=80)
    servings: int = Field(default=1, ge=1, le=100)
    prep_minutes: int | None = Field(default=None, ge=0, le=10000)
    cook_minutes: int | None = Field(default=None, ge=0, le=10000)
    instructions: str | None = Field(default=None, max_length=10000)
    tags: list[str] = Field(default_factory=list, max_length=30)
    ingredients: list[FoodRecipeIngredient] = Field(default_factory=list, max_length=100)


class FoodRecipeUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    image_url: str | None = Field(default=None, max_length=1000)
    description: str | None = Field(default=None, max_length=3000)
    cuisine: str | None = Field(default=None, max_length=80)
    meal_type: str | None = Field(default=None, max_length=80)
    servings: int | None = Field(default=None, ge=1, le=100)
    prep_minutes: int | None = Field(default=None, ge=0, le=10000)
    cook_minutes: int | None = Field(default=None, ge=0, le=10000)
    instructions: str | None = Field(default=None, max_length=10000)
    tags: list[str] | None = Field(default=None, max_length=30)
    ingredients: list[FoodRecipeIngredient] | None = Field(default=None, max_length=100)


PostLimit = Annotated[int, Query(ge=1, le=20)]
PostOffset = Annotated[int, Query(ge=0)]
AdminPostStatus = Annotated[Literal["all", "draft", "published"], Query()]
LeadStatusFilter = Annotated[Literal["all", "new", "contacted", "proposal_sent", "booked", "closed"], Query()]
LeadSearchQuery = Annotated[str | None, Query(max_length=120)]


app = FastAPI(
    title="PRJ008 API",
    version="0.1.0",
    description="Backend API for the PRJ008 web development project.",
)

def configured_origins() -> list[str]:
    """Read explicit CORS origins for local or production deployment."""
    value = os.getenv(
        "API_ALLOWED_ORIGINS",
        "http://localhost:8000,http://127.0.0.1:8000",
    )
    return [origin.strip() for origin in value.split(",") if origin.strip()]


app.add_middleware(
    CORSMiddleware,
    allow_origins=configured_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["*"],
)

initialize_database()
with get_session() as startup_session:
    seed_default_blog_posts(startup_session)
    seed_default_portfolio_content(startup_session)
    sync_default_portfolio_projects(startup_session)
    seed_default_categories(startup_session)
    ensure_bootstrap_admin_user(startup_session)


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    """Return the process health status."""
    return {"status": "ok", "service": "prj008-api"}


@app.post("/api/v1/auth/login", tags=["auth"])
def admin_login(payload: AdminLoginRequest) -> dict[str, Any]:
    """Authenticate an admin user and return a short-lived access token."""
    with get_session() as session:
        user = authenticate_admin_user(session, payload.email, payload.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="invalid admin credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        access_token = create_access_token(user)
    except RuntimeError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error),
        ) from error
    return {"access_token": access_token, "token_type": "bearer", "user": user}


@app.get("/api/v1/auth/me", tags=["auth"])
def admin_me(
    credentials: Annotated[
        Any,
        Depends(bearer_scheme),
    ],
) -> dict[str, Any]:
    """Return the current signed-token admin session."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="admin bearer token required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    claims = verify_access_token(credentials.credentials)
    if claims is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="invalid admin bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return {
        "user": {
            "id": int(claims["sub"]),
            "email": claims["email"],
            "role": claims["role"],
        }
    }


@app.post(
    "/api/v1/auth/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["auth"],
)
def admin_logout() -> Response:
    """Acknowledge logout for the stateless browser session token."""
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get(
    "/api/v1/stocks/portfolio",
    dependencies=[Depends(require_stock_read_token)],
    tags=["stocks"],
)
def portfolio() -> dict[str, Any]:
    """Return private portfolio data read through SQLAlchemy."""
    with get_session() as session:
        return get_portfolio(session)


@app.get(
    "/api/v1/stocks/journals",
    dependencies=[Depends(require_stock_read_token)],
    tags=["stocks"],
)
def journals() -> dict[str, Any]:
    """Return private ticker journals read through SQLAlchemy."""
    with get_session() as session:
        return get_journals(session)


@app.get(
    "/api/v1/stocks/analysis-context",
    dependencies=[Depends(require_stock_read_token)],
    tags=["stocks"],
)
def stock_analysis_context(ticker: str | None = None) -> dict[str, Any]:
    """Return a consistent read-only snapshot for stock analysis clients."""
    with get_session() as session:
        portfolio_data = get_portfolio(session)
        journals_data = get_journals(session)
        analysis_history = get_analysis_history(session, ticker, limit=50)
    return {
        "schema_version": 1,
        "source": "prj008-database",
        "generated_at": int(time.time()),
        "portfolio": portfolio_data,
        "journals": journals_data,
        "analysis_history": analysis_history,
    }


@app.get(
    "/api/v1/stocks/analysis-history",
    dependencies=[Depends(require_stock_read_token)],
    tags=["stocks"],
)
def stock_analysis_history(
    ticker: str | None = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> dict[str, Any]:
    """Return stored stock-analysis reviews and lessons."""
    with get_session() as session:
        return get_analysis_history(session, ticker, limit=limit)


@app.post(
    "/api/v1/stocks/analysis-reviews",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_stock_write_token)],
    tags=["stocks"],
)
def create_stock_analysis_review(payload: AnalysisReviewCreate) -> dict[str, Any]:
    """Store an idempotent review of a prior stock analysis."""
    values = payload.model_dump()
    values["ticker"] = values["ticker"].strip().upper()
    if not values["ticker"]:
        raise HTTPException(status_code=422, detail="ticker must not be blank")
    with get_session() as session:
        return {"review": create_analysis_review(session, values)}


@app.post(
    "/api/v1/stocks/analysis-lessons",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_stock_write_token)],
    tags=["stocks"],
)
def create_stock_analysis_lesson(payload: AnalysisLessonCreate) -> dict[str, Any]:
    """Store an idempotent ticker-specific or shared analysis lesson."""
    values = payload.model_dump()
    if values.get("ticker"):
        values["ticker"] = values["ticker"].strip().upper()
    with get_session() as session:
        try:
            return {"lesson": create_analysis_lesson(session, values)}
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error


@app.get("/api/v1/blog/posts", tags=["blog"])
def blog_posts(limit: PostLimit = 6, offset: PostOffset = 0) -> dict[str, Any]:
    """Return published blog posts for the personal site."""
    with get_session() as session:
        return list_published_posts(session, limit, offset)


@app.get("/api/v1/blog/posts/{slug}", tags=["blog"])
def blog_post(slug: str) -> dict[str, Any]:
    """Return one published blog post."""
    with get_session() as session:
        post = get_published_post(session, slug)
    if post is None:
        raise HTTPException(status_code=404, detail="blog post not found")
    return {"post": post}


@app.get("/api/v1/portfolio/content", tags=["portfolio"])
def public_portfolio_content() -> dict[str, Any]:
    """Return managed public portfolio content."""
    with get_session() as session:
        return {"content": get_portfolio_content(session)}


def clean_lead_payload(values: dict[str, Any]) -> dict[str, Any]:
    """Trim public lead payloads before persistence."""

    cleaned = dict(values)
    for key, value in cleaned.items():
        if isinstance(value, str):
            cleaned[key] = value.strip()
            if not cleaned[key] and key not in {"email", "phone", "preferred_date", "follow_up_at"}:
                raise HTTPException(status_code=422, detail=f"{key} must not be blank")
            if not cleaned[key]:
                cleaned[key] = None
    if cleaned.get("channel") and cleaned["channel"] not in VALID_LEAD_CHANNELS:
        raise HTTPException(status_code=422, detail="invalid lead channel")
    if "email" in cleaned or "phone" in cleaned:
        if not cleaned.get("email") and not cleaned.get("phone"):
            raise HTTPException(status_code=422, detail="email or phone is required")
    return cleaned


@app.post("/api/v1/leads", status_code=status.HTTP_201_CREATED, tags=["leads"])
def create_service_lead(payload: LeadCreate) -> dict[str, Any]:
    """Capture one inquiry from a service-business demo site."""

    values = clean_lead_payload(payload.model_dump())
    with get_session() as session:
        lead = create_lead(session, values)
    return {"lead": lead}


@app.get(
    "/api/v1/admin/portfolio/content",
    tags=["portfolio-admin"],
    dependencies=[Depends(require_admin_token)],
)
def admin_portfolio_content() -> dict[str, Any]:
    """Return editable portfolio content for the Admin Console."""
    with get_session() as session:
        return {"content": get_portfolio_content(session)}


@app.get(
    "/api/v1/admin/summary",
    tags=["admin"],
    dependencies=[Depends(require_admin_token)],
)
def admin_summary() -> dict[str, Any]:
    """Return lightweight Admin Console overview counts."""

    with get_session() as session:
        return {
            "blog_posts": count_admin_posts(session),
            "service_leads": count_leads(session),
        }


@app.get("/api/v1/admin/food", tags=["food-admin"], dependencies=[Depends(require_admin_token)])
def admin_food(q: str | None = None, pantry: str | None = None) -> dict[str, Any]:
    """Return ingredients, recipes, nutrition rollups, and pantry matches."""
    pantry_ids = []
    if pantry:
        try:
            pantry_ids = [int(value) for value in pantry.split(",") if value.strip()]
        except ValueError as error:
            raise HTTPException(status_code=422, detail="pantry must be comma-separated ingredient IDs") from error
    with get_session() as session:
        return list_food(session, q, pantry_ids)


@app.post("/api/v1/admin/food/ingredients", status_code=status.HTTP_201_CREATED, tags=["food-admin"], dependencies=[Depends(require_admin_token)])
def admin_create_food_ingredient(payload: FoodIngredientCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            return {"ingredient": create_ingredient(session, payload.model_dump())}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.patch("/api/v1/admin/food/ingredients/{ingredient_id}", tags=["food-admin"], dependencies=[Depends(require_admin_token)])
def admin_update_food_ingredient(ingredient_id: int, payload: FoodIngredientUpdate) -> dict[str, Any]:
    try:
        with get_session() as session:
            ingredient = update_ingredient(session, ingredient_id, payload.model_dump(exclude_unset=True))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if ingredient is None:
        raise HTTPException(status_code=404, detail="ingredient not found")
    return {"ingredient": ingredient}


@app.post("/api/v1/admin/food/recipes", status_code=status.HTTP_201_CREATED, tags=["food-admin"], dependencies=[Depends(require_admin_token)])
def admin_create_food_recipe(payload: FoodRecipeCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            return {"recipe": create_recipe(session, payload.model_dump())}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.patch("/api/v1/admin/food/recipes/{recipe_id}", tags=["food-admin"], dependencies=[Depends(require_admin_token)])
def admin_update_food_recipe(recipe_id: int, payload: FoodRecipeUpdate) -> dict[str, Any]:
    try:
        with get_session() as session:
            recipe = update_recipe(session, recipe_id, payload.model_dump(exclude_unset=True))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if recipe is None:
        raise HTTPException(status_code=404, detail="recipe not found")
    return {"recipe": recipe}


@app.delete("/api/v1/admin/food/recipes/{recipe_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["food-admin"], dependencies=[Depends(require_admin_token)])
def admin_delete_food_recipe(recipe_id: int) -> Response:
    with get_session() as session:
        if not delete_recipe(session, recipe_id):
            raise HTTPException(status_code=404, detail="recipe not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get(
    "/api/v1/admin/shifts",
    tags=["shifts-admin"],
    dependencies=[Depends(require_admin_token)],
)
def admin_shifts(
    from_date: str | None = None,
    to_date: str | None = None,
) -> dict[str, Any]:
    """Return database-backed cleaning shifts for the authenticated admin."""

    try:
        with get_session() as session:
            return list_shifts(session, from_date=from_date, to_date=to_date)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post(
    "/api/v1/admin/shifts",
    status_code=status.HTTP_201_CREATED,
    tags=["shifts-admin"],
    dependencies=[Depends(require_admin_token)],
)
def create_admin_shift(payload: CleaningShiftCreate) -> dict[str, Any]:
    """Create a cleaning shift and calculate hours and income server-side."""

    try:
        with get_session() as session:
            return {"shift": create_shift(session, payload.model_dump())}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.patch(
    "/api/v1/admin/shifts/{shift_id}",
    tags=["shifts-admin"],
    dependencies=[Depends(require_admin_token)],
)
def update_admin_shift(shift_id: int, payload: CleaningShiftUpdate) -> dict[str, Any]:
    """Update a cleaning shift and recalculate derived values."""

    try:
        with get_session() as session:
            shift = update_shift(session, shift_id, payload.model_dump(exclude_unset=True))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if shift is None:
        raise HTTPException(status_code=404, detail="shift not found")
    return {"shift": shift}


@app.delete(
    "/api/v1/admin/shifts/{shift_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["shifts-admin"],
    dependencies=[Depends(require_admin_token)],
)
def delete_admin_shift(shift_id: int) -> Response:
    """Delete one cleaning shift from the shared database."""

    with get_session() as session:
        if not delete_shift(session, shift_id):
            raise HTTPException(status_code=404, detail="shift not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get(
    "/api/v1/admin/weekly-payments",
    tags=["shifts-admin"],
    dependencies=[Depends(require_admin_token)],
)
def admin_weekly_payments() -> dict[str, Any]:
    """Return recorded Monday-to-Sunday cleaning payroll receipts."""

    with get_session() as session:
        return list_weekly_payments(session)


@app.put(
    "/api/v1/admin/weekly-payments/{week_start}",
    tags=["shifts-admin"],
    dependencies=[Depends(require_admin_token)],
)
def upsert_admin_weekly_payment(
    week_start: str,
    payload: WeeklyPaymentUpsert,
) -> dict[str, Any]:
    """Create or replace the received payment for a Monday-to-Sunday week."""

    try:
        with get_session() as session:
            payment = upsert_weekly_payment(session, week_start, payload.model_dump())
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {"payment": payment}


@app.delete(
    "/api/v1/admin/weekly-payments/{week_start}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["shifts-admin"],
    dependencies=[Depends(require_admin_token)],
)
def delete_admin_weekly_payment(week_start: str) -> Response:
    """Remove a payroll receipt so the week returns to unpaid."""

    try:
        with get_session() as session:
            deleted = delete_weekly_payment(session, week_start)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if not deleted:
        raise HTTPException(status_code=404, detail="weekly payment not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/api/v1/admin/money/overview", tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def admin_money_overview(currency: str | None = None) -> dict[str, Any]:
    try:
        with get_session() as session:
            return money_overview(session, currency)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.get("/api/v1/admin/money/dashboard", tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def admin_money_dashboard(currency: str | None = None) -> dict[str, Any]:
    try:
        with get_session() as session:
            return money_dashboard(session, currency)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.get("/api/v1/admin/money/loans", tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def admin_money_loans(currency: str | None = None) -> dict[str, Any]:
    try:
        with get_session() as session:
            return list_loans(session, currency)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/v1/admin/money/loans", status_code=status.HTTP_201_CREATED, tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_money_loan(payload: MoneyLoanCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            return {"loan": create_loan(session, payload.model_dump())}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/v1/admin/money/loans/{loan_id}/payments", status_code=status.HTTP_201_CREATED, tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_money_loan_payment(loan_id: int, payload: MoneyLoanPaymentCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            return {"loan": create_loan_payment(session, loan_id, payload.model_dump())}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.get("/api/v1/admin/money/wallets", tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def admin_money_wallets(include_archived: bool = False) -> dict[str, Any]:
    with get_session() as session:
        return list_wallets(session, include_archived)


@app.post("/api/v1/admin/money/wallets", status_code=status.HTTP_201_CREATED, tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_money_wallet(payload: MoneyWalletCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            return {"wallet": create_wallet(session, payload.model_dump())}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.patch("/api/v1/admin/money/wallets/{wallet_id}", tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def update_admin_money_wallet(wallet_id: int, payload: MoneyWalletUpdate) -> dict[str, Any]:
    try:
        with get_session() as session:
            wallet = update_wallet(session, wallet_id, payload.model_dump(exclude_unset=True))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if wallet is None:
        raise HTTPException(status_code=404, detail="wallet not found")
    return {"wallet": wallet}


@app.delete("/api/v1/admin/money/wallets/{wallet_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def delete_admin_money_wallet(wallet_id: int) -> Response:
    try:
        with get_session() as session:
            if not delete_wallet(session, wallet_id):
                raise HTTPException(status_code=404, detail="wallet not found")
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/api/v1/admin/money/categories", tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def admin_money_categories(include_archived: bool = False) -> dict[str, Any]:
    with get_session() as session:
        return list_categories(session, include_archived)


@app.post("/api/v1/admin/money/categories", status_code=status.HTTP_201_CREATED, tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_money_category(payload: MoneyCategoryCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            return {"category": create_category(session, payload.model_dump())}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.patch("/api/v1/admin/money/categories/{category_id}", tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def update_admin_money_category(category_id: int, payload: MoneyCategoryUpdate) -> dict[str, Any]:
    try:
        with get_session() as session:
            category = update_category(session, category_id, payload.model_dump(exclude_unset=True))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if category is None:
        raise HTTPException(status_code=404, detail="category not found")
    return {"category": category}


@app.delete("/api/v1/admin/money/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def archive_admin_money_category(category_id: int) -> Response:
    try:
        with get_session() as session:
            archived = archive_category(session, category_id)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if not archived:
        raise HTTPException(status_code=404, detail="category not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/api/v1/admin/money/transactions", tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def admin_money_transactions(currency: str | None = None, from_date: str | None = None, to_date: str | None = None, transaction_type: str | None = None) -> dict[str, Any]:
    try:
        with get_session() as session:
            return list_transactions(session, currency, from_date, to_date, transaction_type)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/v1/admin/money/transactions", status_code=status.HTTP_201_CREATED, tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_money_transaction(payload: MoneyTransactionCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            return {"transaction": create_transaction(session, payload.model_dump())}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.patch("/api/v1/admin/money/transactions/{transaction_id}", tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def update_admin_money_transaction(transaction_id: int, payload: MoneyTransactionUpdate) -> dict[str, Any]:
    try:
        with get_session() as session:
            transaction = update_transaction(session, transaction_id, payload.model_dump(exclude_unset=True))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if transaction is None:
        raise HTTPException(status_code=404, detail="transaction not found")
    return {"transaction": transaction}


@app.delete("/api/v1/admin/money/transactions/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def delete_admin_money_transaction(transaction_id: int) -> Response:
    with get_session() as session:
        if not delete_transaction(session, transaction_id):
            raise HTTPException(status_code=404, detail="transaction not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/api/v1/admin/money/cleaning-payments/{payment_id}/transaction", status_code=status.HTTP_201_CREATED, tags=["money-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_cleaning_payment_transaction(payment_id: int, payload: CleaningPaymentTransactionCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            return {"transaction": create_cleaning_payment_transaction(session, payment_id, payload.wallet_id, payload.category_id)}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.get("/api/v1/admin/people", tags=["people-admin"], dependencies=[Depends(require_admin_token)])
def admin_people(q: str | None = None) -> dict[str, Any]:
    with get_session() as session:
        return list_people(session, q)


@app.get("/api/v1/admin/people/{person_id}", tags=["people-admin"], dependencies=[Depends(require_admin_token)])
def admin_person(person_id: int) -> dict[str, Any]:
    with get_session() as session:
        person = get_person(session, person_id)
    if person is None:
        raise HTTPException(status_code=404, detail="person not found")
    return {"person": person}


@app.post("/api/v1/admin/people", status_code=status.HTTP_201_CREATED, tags=["people-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_person(payload: PersonCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            return {"person": create_person(session, payload.model_dump())}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.patch("/api/v1/admin/people/{person_id}", tags=["people-admin"], dependencies=[Depends(require_admin_token)])
def update_admin_person(person_id: int, payload: PersonUpdate) -> dict[str, Any]:
    try:
        with get_session() as session:
            person = update_person(session, person_id, payload.model_dump(exclude_unset=True))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if person is None:
        raise HTTPException(status_code=404, detail="person not found")
    return {"person": person}


@app.delete("/api/v1/admin/people/{person_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["people-admin"], dependencies=[Depends(require_admin_token)])
def archive_admin_person(person_id: int) -> Response:
    with get_session() as session:
        if not archive_person(session, person_id):
            raise HTTPException(status_code=404, detail="person not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/api/v1/admin/people-fields", tags=["people-admin"], dependencies=[Depends(require_admin_token)])
def admin_people_fields() -> dict[str, Any]:
    with get_session() as session:
        fields = list_people_fields(session)
    return {"total": len(fields), "fields": fields}


@app.post("/api/v1/admin/people-fields", status_code=status.HTTP_201_CREATED, tags=["people-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_people_field(payload: TaskCustomFieldCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            return {"field": create_people_field(session, payload.model_dump())}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.delete("/api/v1/admin/people-fields/{field_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["people-admin"], dependencies=[Depends(require_admin_token)])
def archive_admin_people_field(field_id: int) -> Response:
    with get_session() as session:
        if not archive_people_field(session, field_id):
            raise HTTPException(status_code=404, detail="people field not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/api/v1/admin/people/{person_id}/links", status_code=status.HTTP_201_CREATED, tags=["people-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_person_link(person_id: int, payload: PersonEntityLinkCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            return {"link": create_person_link(session, person_id, payload.model_dump())}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.get("/api/v1/admin/companies", tags=["companies-admin"], dependencies=[Depends(require_admin_token)])
def admin_companies(q: str | None = None) -> dict[str, Any]:
    with get_session() as session: return list_companies(session, q)


@app.get("/api/v1/admin/companies/{company_id}", tags=["companies-admin"], dependencies=[Depends(require_admin_token)])
def admin_company(company_id: int) -> dict[str, Any]:
    with get_session() as session: company = get_company(session, company_id)
    if company is None: raise HTTPException(status_code=404, detail="company not found")
    return {"company": company}


@app.post("/api/v1/admin/companies", status_code=status.HTTP_201_CREATED, tags=["companies-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_company(payload: CompanyCreate) -> dict[str, Any]:
    try:
        with get_session() as session: return {"company": create_company(session, payload.model_dump())}
    except ValueError as error: raise HTTPException(status_code=422, detail=str(error)) from error


@app.patch("/api/v1/admin/companies/{company_id}", tags=["companies-admin"], dependencies=[Depends(require_admin_token)])
def update_admin_company(company_id: int, payload: CompanyUpdate) -> dict[str, Any]:
    try:
        with get_session() as session: company = update_company(session, company_id, payload.model_dump(exclude_unset=True))
    except ValueError as error: raise HTTPException(status_code=422, detail=str(error)) from error
    if company is None: raise HTTPException(status_code=404, detail="company not found")
    return {"company": company}


@app.delete("/api/v1/admin/companies/{company_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["companies-admin"], dependencies=[Depends(require_admin_token)])
def archive_admin_company(company_id: int) -> Response:
    with get_session() as session:
        if not archive_entity(session, "company", company_id): raise HTTPException(status_code=404, detail="company not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/api/v1/admin/projects", tags=["projects-admin"], dependencies=[Depends(require_admin_token)])
def admin_projects(q: str | None = None) -> dict[str, Any]:
    with get_session() as session: return list_projects(session, q)


@app.get("/api/v1/admin/projects/{project_id}", tags=["projects-admin"], dependencies=[Depends(require_admin_token)])
def admin_project(project_id: int) -> dict[str, Any]:
    with get_session() as session: project = get_project(session, project_id)
    if project is None: raise HTTPException(status_code=404, detail="project not found")
    return {"project": project}


@app.post("/api/v1/admin/projects", status_code=status.HTTP_201_CREATED, tags=["projects-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_project(payload: ProjectCreate) -> dict[str, Any]:
    try:
        with get_session() as session: return {"project": create_project(session, payload.model_dump())}
    except ValueError as error: raise HTTPException(status_code=422, detail=str(error)) from error


@app.patch("/api/v1/admin/projects/{project_id}", tags=["projects-admin"], dependencies=[Depends(require_admin_token)])
def update_admin_project(project_id: int, payload: ProjectUpdate) -> dict[str, Any]:
    try:
        with get_session() as session: project = update_project(session, project_id, payload.model_dump(exclude_unset=True))
    except ValueError as error: raise HTTPException(status_code=422, detail=str(error)) from error
    if project is None: raise HTTPException(status_code=404, detail="project not found")
    return {"project": project}


@app.delete("/api/v1/admin/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["projects-admin"], dependencies=[Depends(require_admin_token)])
def archive_admin_project(project_id: int) -> Response:
    with get_session() as session:
        if not archive_entity(session, "project", project_id): raise HTTPException(status_code=404, detail="project not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/api/v1/admin/company-fields", tags=["companies-admin"], dependencies=[Depends(require_admin_token)])
def admin_company_fields() -> dict[str, Any]:
    with get_session() as session: fields = list_entity_fields(session, "company")
    return {"total": len(fields), "fields": fields}


@app.post("/api/v1/admin/company-fields", status_code=status.HTTP_201_CREATED, tags=["companies-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_company_field(payload: TaskCustomFieldCreate) -> dict[str, Any]:
    try:
        with get_session() as session: return {"field": create_entity_field(session, "company", payload.model_dump())}
    except ValueError as error: raise HTTPException(status_code=422, detail=str(error)) from error


@app.delete("/api/v1/admin/company-fields/{field_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["companies-admin"], dependencies=[Depends(require_admin_token)])
def archive_admin_company_field(field_id: int) -> Response:
    with get_session() as session:
        if not archive_entity_field(session, "company", field_id): raise HTTPException(status_code=404, detail="field not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/api/v1/admin/project-fields", tags=["projects-admin"], dependencies=[Depends(require_admin_token)])
def admin_project_fields() -> dict[str, Any]:
    with get_session() as session: fields = list_entity_fields(session, "project")
    return {"total": len(fields), "fields": fields}


@app.post("/api/v1/admin/project-fields", status_code=status.HTTP_201_CREATED, tags=["projects-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_project_field(payload: TaskCustomFieldCreate) -> dict[str, Any]:
    try:
        with get_session() as session: return {"field": create_entity_field(session, "project", payload.model_dump())}
    except ValueError as error: raise HTTPException(status_code=422, detail=str(error)) from error


@app.delete("/api/v1/admin/project-fields/{field_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["projects-admin"], dependencies=[Depends(require_admin_token)])
def archive_admin_project_field(field_id: int) -> Response:
    with get_session() as session:
        if not archive_entity_field(session, "project", field_id): raise HTTPException(status_code=404, detail="field not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/api/v1/admin/tasks", tags=["tasks-admin"], dependencies=[Depends(require_admin_token)])
def admin_tasks(
    status_filter: str = "all",
    planned_from: str | None = None,
    planned_to: str | None = None,
    owner: str | None = None,
    q: str | None = None,
) -> dict[str, Any]:
    """Return active tasks with checklist and custom-field values."""
    try:
        with get_session() as session:
            return list_tasks(session, status_filter, planned_from, planned_to, owner, q)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/v1/admin/tasks", status_code=status.HTTP_201_CREATED, tags=["tasks-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_task(payload: TaskCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            return {"task": create_task(session, payload.model_dump())}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.patch("/api/v1/admin/tasks/{task_id}", tags=["tasks-admin"], dependencies=[Depends(require_admin_token)])
def update_admin_task(task_id: int, payload: TaskUpdate) -> dict[str, Any]:
    try:
        with get_session() as session:
            task = update_task(session, task_id, payload.model_dump(exclude_unset=True))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if task is None:
        raise HTTPException(status_code=404, detail="task not found")
    return {"task": task}


@app.delete("/api/v1/admin/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["tasks-admin"], dependencies=[Depends(require_admin_token)])
def archive_admin_task(task_id: int) -> Response:
    with get_session() as session:
        if not archive_task(session, task_id):
            raise HTTPException(status_code=404, detail="task not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/api/v1/admin/task-fields", tags=["tasks-admin"], dependencies=[Depends(require_admin_token)])
def admin_task_fields() -> dict[str, Any]:
    with get_session() as session:
        fields = list_custom_fields(session)
    return {"total": len(fields), "fields": fields}


@app.post("/api/v1/admin/task-fields", status_code=status.HTTP_201_CREATED, tags=["tasks-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_task_field(payload: TaskCustomFieldCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            return {"field": create_custom_field(session, payload.model_dump())}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.patch("/api/v1/admin/task-fields/{field_id}", tags=["tasks-admin"], dependencies=[Depends(require_admin_token)])
def update_admin_task_field(field_id: int, payload: TaskCustomFieldUpdate) -> dict[str, Any]:
    try:
        with get_session() as session:
            field = update_custom_field(session, field_id, payload.model_dump(exclude_unset=True))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if field is None:
        raise HTTPException(status_code=404, detail="task field not found")
    return {"field": field}


@app.delete("/api/v1/admin/task-fields/{field_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["tasks-admin"], dependencies=[Depends(require_admin_token)])
def archive_admin_task_field(field_id: int) -> Response:
    with get_session() as session:
        if not archive_custom_field(session, field_id):
            raise HTTPException(status_code=404, detail="task field not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/api/v1/admin/tasks/{task_id}/checklist", status_code=status.HTTP_201_CREATED, tags=["tasks-admin"], dependencies=[Depends(require_admin_token)])
def create_admin_task_checklist_item(task_id: int, payload: TaskChecklistCreate) -> dict[str, Any]:
    try:
        with get_session() as session:
            item = create_checklist_item(session, task_id, payload.model_dump())
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if item is None:
        raise HTTPException(status_code=404, detail="task not found")
    return {"item": item}


@app.patch("/api/v1/admin/tasks/{task_id}/checklist/{item_id}", tags=["tasks-admin"], dependencies=[Depends(require_admin_token)])
def update_admin_task_checklist_item(task_id: int, item_id: int, payload: TaskChecklistUpdate) -> dict[str, Any]:
    try:
        with get_session() as session:
            item = update_checklist_item(session, task_id, item_id, payload.model_dump(exclude_unset=True))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if item is None:
        raise HTTPException(status_code=404, detail="checklist item not found")
    return {"item": item}


@app.delete("/api/v1/admin/tasks/{task_id}/checklist/{item_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["tasks-admin"], dependencies=[Depends(require_admin_token)])
def delete_admin_task_checklist_item(task_id: int, item_id: int) -> Response:
    with get_session() as session:
        if not delete_checklist_item(session, task_id, item_id):
            raise HTTPException(status_code=404, detail="checklist item not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.patch(
    "/api/v1/admin/portfolio/content",
    tags=["portfolio-admin"],
    dependencies=[Depends(require_admin_token)],
)
def update_admin_portfolio_content(payload: PortfolioContentPayload) -> dict[str, Any]:
    """Replace managed portfolio content through the authenticated admin API."""
    values = payload.model_dump()
    values["about_body"] = [item.strip() for item in values["about_body"] if item.strip()]
    for project in values["projects"]:
        project["tech"] = [item.strip() for item in project["tech"] if item.strip()]
    with get_session() as session:
        return {"content": update_portfolio_content(session, values)}


@app.get(
    "/api/v1/admin/leads",
    tags=["leads-admin"],
    dependencies=[Depends(require_admin_token)],
)
def admin_leads(
    status_filter: LeadStatusFilter = "all",
    q: LeadSearchQuery = None,
) -> dict[str, Any]:
    """Return service-business leads for the Admin Console."""

    with get_session() as session:
        return list_leads(
            session,
            status_filter=None if status_filter == "all" else status_filter,
            search=q.strip() if q else None,
        )


@app.post(
    "/api/v1/admin/leads",
    status_code=status.HTTP_201_CREATED,
    tags=["leads-admin"],
    dependencies=[Depends(require_admin_token)],
)
def create_admin_lead(payload: AdminLeadCreate) -> dict[str, Any]:
    """Create a manual lead from phone, email, or direct messages."""

    values = clean_lead_payload(payload.model_dump())
    with get_session() as session:
        lead = create_lead(session, values)
    return {"lead": lead}


@app.patch(
    "/api/v1/admin/leads/{lead_id}",
    tags=["leads-admin"],
    dependencies=[Depends(require_admin_token)],
)
def update_admin_lead(lead_id: int, payload: LeadUpdate) -> dict[str, Any]:
    """Update one service-business lead workflow status."""

    values = payload.model_dump(exclude_unset=True)
    if "status" in values and values["status"] not in VALID_LEAD_STATUSES:
        raise HTTPException(status_code=422, detail="invalid lead status")
    if (
        "job_stage" in values
        and values["job_stage"] is not None
        and values["job_stage"] not in VALID_JOB_STAGES
    ):
        raise HTTPException(status_code=422, detail="invalid job stage")
    if "admin_note" in values and isinstance(values["admin_note"], str):
        values["admin_note"] = values["admin_note"].strip() or None
    if "follow_up_at" in values and isinstance(values["follow_up_at"], str):
        values["follow_up_at"] = values["follow_up_at"].strip() or None
    for key in ("quote_currency", "deadline_at", "file_url", "delivery_url", "paid_at"):
        if key in values and isinstance(values[key], str):
            values[key] = values[key].strip() or None
    with get_session() as session:
        lead = update_lead(session, lead_id, values)
    if lead is None:
        raise HTTPException(status_code=404, detail="lead not found")
    return {"lead": lead}


@app.get(
    "/api/v1/admin/leads/{lead_id}/activities",
    tags=["leads-admin"],
    dependencies=[Depends(require_admin_token)],
)
def admin_lead_activities(lead_id: int) -> dict[str, Any]:
    """Return timeline activities for one lead."""

    with get_session() as session:
        if list_lead_activities(session, lead_id)["total"] == 0 and update_lead(session, lead_id, {}) is None:
            raise HTTPException(status_code=404, detail="lead not found")
        return list_lead_activities(session, lead_id)


@app.post(
    "/api/v1/admin/leads/{lead_id}/activities",
    status_code=status.HTTP_201_CREATED,
    tags=["leads-admin"],
    dependencies=[Depends(require_admin_token)],
)
def create_admin_lead_activity(lead_id: int, payload: LeadActivityCreate) -> dict[str, Any]:
    """Append one activity note to a lead timeline."""

    values = clean_lead_payload(payload.model_dump())
    with get_session() as session:
        activity = create_lead_activity(session, lead_id, values)
    if activity is None:
        raise HTTPException(status_code=404, detail="lead not found")
    return {"activity": activity}


def normalize_blog_slug(slug: str) -> str:
    """Normalize a slug while keeping validation explicit."""
    normalized = slug.strip().lower()
    if not normalized:
        raise HTTPException(status_code=422, detail="slug must not be blank")
    return normalized


def clean_blog_payload(values: dict[str, Any]) -> dict[str, Any]:
    """Trim text fields from blog write payloads."""
    cleaned = dict(values)
    if "slug" in cleaned and cleaned["slug"] is not None:
        cleaned["slug"] = normalize_blog_slug(cleaned["slug"])
    for key in ("title", "summary", "cover_image_url", "cover_image_alt", "content", "category", "published_at"):
        if key in cleaned and isinstance(cleaned[key], str):
            cleaned[key] = cleaned[key].strip()
            if key in {"cover_image_url", "cover_image_alt", "published_at"} and not cleaned[key]:
                cleaned[key] = None
            elif not cleaned[key]:
                raise HTTPException(status_code=422, detail=f"{key} must not be blank")
    if "tags" in cleaned and cleaned["tags"] is not None:
        cleaned["tags"] = [tag.strip() for tag in cleaned["tags"] if tag.strip()]
    return cleaned


def cloudinary_upload_folder(requested_folder: str | None = None) -> str:
    """Return the configured Cloudinary Media Library folder."""

    folder = requested_folder or os.getenv("CLOUDINARY_UPLOAD_FOLDER") or "prj008/blog"
    return folder.strip().strip("/")


def signed_cloudinary_upload_params(requested_folder: str | None = None) -> dict[str, Any]:
    """Build short-lived signed upload params without exposing the API secret."""

    cloud_name = os.getenv("CLOUDINARY_CLOUD_NAME")
    api_key = os.getenv("CLOUDINARY_API_KEY")
    api_secret = os.getenv("CLOUDINARY_API_SECRET")
    if not cloud_name or not api_key or not api_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cloudinary upload is not configured",
        )

    timestamp = int(time.time())
    params = {
        "asset_folder": cloudinary_upload_folder(requested_folder),
        "timestamp": timestamp,
    }
    payload = "&".join(f"{key}={params[key]}" for key in sorted(params))
    signature = hashlib.sha1(f"{payload}{api_secret}".encode("utf-8")).hexdigest()

    return {
        "cloud_name": cloud_name,
        "api_key": api_key,
        "timestamp": timestamp,
        "signature": signature,
        "asset_folder": params["asset_folder"],
    }


@app.post(
    "/api/v1/admin/uploads/cloudinary-signature",
    tags=["uploads-admin"],
    dependencies=[Depends(require_admin_token)],
)
def create_cloudinary_upload_signature(
    payload: CloudinaryUploadSignatureRequest | None = None,
) -> dict[str, Any]:
    """Return signed params for an authenticated Cloudinary image upload."""

    values = signed_cloudinary_upload_params(payload.folder if payload else None)
    return {"upload": values}


@app.get(
    "/api/v1/admin/blog/posts",
    tags=["blog-admin"],
    dependencies=[Depends(require_admin_token)],
)
def admin_blog_posts(status_filter: AdminPostStatus = "all") -> dict[str, Any]:
    """Return draft and published blog posts for the admin UI."""
    with get_session() as session:
        return list_admin_posts(
            session,
            status_filter=None if status_filter == "all" else status_filter,
        )


@app.post(
    "/api/v1/admin/blog/posts",
    status_code=status.HTTP_201_CREATED,
    tags=["blog-admin"],
    dependencies=[Depends(require_admin_token)],
)
def create_admin_blog_post(payload: BlogPostCreate) -> dict[str, Any]:
    """Create a blog post through the authenticated admin API."""
    values = clean_blog_payload(payload.model_dump())
    with get_session() as session:
        if blog_slug_exists(session, values["slug"]):
            raise HTTPException(status_code=409, detail="blog slug already exists")
        return {"post": create_blog_post(session, values)}


@app.patch(
    "/api/v1/admin/blog/posts/{post_id}",
    tags=["blog-admin"],
    dependencies=[Depends(require_admin_token)],
)
def update_admin_blog_post(post_id: int, payload: BlogPostUpdate) -> dict[str, Any]:
    """Update one blog post through the authenticated admin API."""
    changes = clean_blog_payload(payload.model_dump(exclude_unset=True))
    with get_session() as session:
        if "slug" in changes and blog_slug_exists(session, changes["slug"], post_id):
            raise HTTPException(status_code=409, detail="blog slug already exists")
        updated = update_blog_post(session, post_id, changes)
        if updated is None:
            raise HTTPException(status_code=404, detail="blog post not found")
        return {"post": updated}


@app.delete(
    "/api/v1/admin/blog/posts/{post_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["blog-admin"],
    dependencies=[Depends(require_admin_token)],
)
def delete_admin_blog_post(post_id: int) -> Response:
    """Delete one blog post through the authenticated admin API."""
    with get_session() as session:
        if not delete_blog_post(session, post_id):
            raise HTTPException(status_code=404, detail="blog post not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post(
    "/api/v1/stocks/holdings",
    status_code=status.HTTP_201_CREATED,
    tags=["stocks"],
    dependencies=[Depends(require_admin_token)],
)
def create_portfolio_holding(
    payload: HoldingCreate,
    actor: Annotated[str, Depends(get_admin_actor)],
) -> dict[str, Any]:
    """Create a holding and persist it through SQLAlchemy."""
    values = payload.model_dump()
    values["ticker"] = values["ticker"].strip().upper()
    if not values["ticker"]:
        raise HTTPException(status_code=422, detail="ticker must not be blank")

    with get_session() as session:
        if holding_exists(session, values["ticker"]):
            raise HTTPException(status_code=409, detail="holding ticker already exists")
        return {"holding": create_holding(session, values, actor=actor)}


@app.patch(
    "/api/v1/stocks/holdings/{holding_id}",
    tags=["stocks"],
    dependencies=[Depends(require_admin_token)],
)
def update_portfolio_holding(
    holding_id: int,
    payload: HoldingUpdate,
    actor: Annotated[str, Depends(get_admin_actor)],
) -> dict[str, Any]:
    """Update selected holding fields and persist them through SQLAlchemy."""
    changes = payload.model_dump(exclude_unset=True)
    with get_session() as session:
        updated = update_holding(session, holding_id, changes, actor=actor)
        if updated is None:
            raise HTTPException(status_code=404, detail="holding not found")
        return {"holding": updated}


@app.delete(
    "/api/v1/stocks/holdings/{holding_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["stocks"],
    dependencies=[Depends(require_admin_token)],
)
def delete_portfolio_holding(
    holding_id: int,
    actor: Annotated[str, Depends(get_admin_actor)],
) -> Response:
    """Close a holding through an auditable zero-quantity adjustment."""
    with get_session() as session:
        if not delete_holding(session, holding_id, actor=actor):
            raise HTTPException(status_code=404, detail="holding not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post(
    "/api/v1/stocks/watchlist",
    status_code=status.HTTP_201_CREATED,
    tags=["stocks"],
    dependencies=[Depends(require_admin_token)],
)
def create_portfolio_watchlist_item(
    payload: WatchlistCreate,
    actor: Annotated[str, Depends(get_admin_actor)],
) -> dict[str, Any]:
    """Add a ticker to the portfolio watchlist."""
    ticker = payload.ticker.strip().upper()
    if not ticker:
        raise HTTPException(status_code=422, detail="ticker must not be blank")

    with get_session() as session:
        if watchlist_exists(session, ticker):
            raise HTTPException(status_code=409, detail="watchlist ticker already exists")
        return {"watchlist_item": create_watchlist_item(session, ticker, actor=actor)}


@app.delete(
    "/api/v1/stocks/watchlist/{ticker}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["stocks"],
    dependencies=[Depends(require_admin_token)],
)
def delete_portfolio_watchlist_item(
    ticker: str,
    actor: Annotated[str, Depends(get_admin_actor)],
) -> Response:
    """Remove a ticker from the portfolio watchlist."""
    with get_session() as session:
        if not delete_watchlist_item(session, ticker.strip().upper(), actor=actor):
            raise HTTPException(status_code=404, detail="watchlist ticker not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post(
    "/api/v1/stocks/journals",
    status_code=status.HTTP_201_CREATED,
    tags=["stocks"],
    dependencies=[Depends(require_admin_token)],
)
def create_stock_journal(
    payload: JournalUpsert,
    actor: Annotated[str, Depends(get_admin_actor)],
) -> dict[str, Any]:
    """Create a journal with thesis fields."""
    values = payload.model_dump()
    ticker = values.pop("ticker").strip().upper()
    if not ticker:
        raise HTTPException(status_code=422, detail="ticker must not be blank")

    with get_session() as session:
        if journal_exists(session, ticker):
            raise HTTPException(status_code=409, detail="journal ticker already exists")
        return {"journal": upsert_journal(session, ticker, values, actor=actor)}


@app.patch(
    "/api/v1/stocks/journals/{ticker}",
    tags=["stocks"],
    dependencies=[Depends(require_admin_token)],
)
def update_stock_journal(
    ticker: str,
    payload: JournalUpdate,
    actor: Annotated[str, Depends(get_admin_actor)],
) -> dict[str, Any]:
    """Update a journal's editable thesis fields."""
    normalized_ticker = ticker.strip().upper()
    changes = payload.model_dump(exclude_unset=True)

    with get_session() as session:
        if not journal_exists(session, normalized_ticker):
            raise HTTPException(status_code=404, detail="journal not found")
        return {"journal": upsert_journal(session, normalized_ticker, changes, actor=actor)}


@app.delete(
    "/api/v1/stocks/journals/{ticker}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["stocks"],
    dependencies=[Depends(require_admin_token)],
)
def delete_stock_journal(
    ticker: str,
    actor: Annotated[str, Depends(get_admin_actor)],
) -> Response:
    """Delete a journal and its child rows."""
    with get_session() as session:
        if not delete_journal(session, ticker.strip().upper(), actor=actor):
            raise HTTPException(status_code=404, detail="journal not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post(
    "/api/v1/stocks/trades",
    status_code=status.HTTP_201_CREATED,
    tags=["stocks"],
    dependencies=[Depends(require_admin_token)],
)
def create_stock_trade(
    payload: TradeCreate,
    actor: Annotated[str, Depends(get_admin_actor)],
) -> dict[str, Any]:
    """Create a trade row for a ticker journal."""
    values = payload.model_dump()
    values["ticker"] = values["ticker"].strip().upper()
    values["type"] = values["type"].strip().upper()
    if not values["ticker"]:
        raise HTTPException(status_code=422, detail="ticker must not be blank")
    if not values["type"]:
        raise HTTPException(status_code=422, detail="type must not be blank")
    if values["type"] not in VALID_TRADE_TYPES:
        raise HTTPException(status_code=422, detail="unsupported trade type")

    with get_session() as session:
        try:
            return {"trade": create_trade(session, values, actor=actor)}
        except ValueError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error


@app.patch(
    "/api/v1/stocks/trades/{trade_id}",
    tags=["stocks"],
    dependencies=[Depends(require_admin_token)],
)
def update_stock_trade(
    trade_id: int,
    payload: TradeUpdate,
    actor: Annotated[str, Depends(get_admin_actor)],
) -> dict[str, Any]:
    """Update selected fields on a trade row."""
    changes = payload.model_dump(exclude_unset=True)
    if "type" in changes and changes["type"] is not None:
        changes["type"] = changes["type"].strip().upper()
        if not changes["type"]:
            raise HTTPException(status_code=422, detail="type must not be blank")
        if changes["type"] not in VALID_TRADE_TYPES:
            raise HTTPException(status_code=422, detail="unsupported trade type")

    with get_session() as session:
        try:
            updated = update_trade(session, trade_id, changes, actor=actor)
        except ValueError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        if updated is None:
            raise HTTPException(status_code=404, detail="trade not found")
        return {"trade": updated}


@app.delete(
    "/api/v1/stocks/trades/{trade_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["stocks"],
    dependencies=[Depends(require_admin_token)],
)
def delete_stock_trade(
    trade_id: int,
    actor: Annotated[str, Depends(get_admin_actor)],
) -> Response:
    """Delete one trade row."""
    with get_session() as session:
        try:
            if not delete_trade(session, trade_id, actor=actor):
                raise HTTPException(status_code=404, detail="trade not found")
        except ValueError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get(
    "/api/v1/stocks/audit-logs",
    dependencies=[Depends(require_admin_token)],
    tags=["stocks"],
)
def stock_audit_logs(limit: Annotated[int, Query(ge=1, le=200)] = 100) -> dict[str, Any]:
    """Return recent immutable changes made through the Stocks Admin Console."""

    with get_session() as session:
        return {"logs": get_stock_audit_logs(session, limit=limit)}
