PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS stocks (
    ticker TEXT PRIMARY KEY,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS portfolios (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    updated_at TEXT NOT NULL,
    note TEXT
);

CREATE TABLE IF NOT EXISTS holdings (
    id INTEGER PRIMARY KEY,
    portfolio_id INTEGER NOT NULL REFERENCES portfolios(id),
    ticker TEXT NOT NULL UNIQUE REFERENCES stocks(ticker),
    quantity INTEGER NOT NULL CHECK (quantity >= 0),
    avg_cost INTEGER NOT NULL CHECK (avg_cost >= 0),
    entry_date TEXT NOT NULL,
    stop_loss INTEGER CHECK (stop_loss IS NULL OR stop_loss >= 0),
    status TEXT NOT NULL,
    note TEXT
);

CREATE TABLE IF NOT EXISTS holding_targets (
    id INTEGER PRIMARY KEY,
    holding_id INTEGER NOT NULL REFERENCES holdings(id) ON DELETE CASCADE,
    target_order INTEGER NOT NULL CHECK (target_order > 0),
    price INTEGER NOT NULL CHECK (price >= 0),
    UNIQUE (holding_id, target_order)
);

CREATE TABLE IF NOT EXISTS watchlist_items (
    portfolio_id INTEGER NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    ticker TEXT NOT NULL REFERENCES stocks(ticker),
    PRIMARY KEY (portfolio_id, ticker)
);

CREATE TABLE IF NOT EXISTS journals (
    ticker TEXT PRIMARY KEY REFERENCES stocks(ticker),
    buffett TEXT,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS journal_snapshots (
    id INTEGER PRIMARY KEY,
    ticker TEXT NOT NULL REFERENCES journals(ticker) ON DELETE CASCADE,
    snapshot_date TEXT NOT NULL,
    price INTEGER NOT NULL CHECK (price >= 0),
    change_percent REAL,
    rsi REAL CHECK (rsi IS NULL OR (rsi >= 0 AND rsi <= 100)),
    macd TEXT,
    score TEXT,
    recommendation TEXT,
    note TEXT,
    UNIQUE (ticker, snapshot_date)
);

CREATE TABLE IF NOT EXISTS trades (
    id INTEGER PRIMARY KEY,
    ticker TEXT NOT NULL REFERENCES journals(ticker) ON DELETE CASCADE,
    trade_date TEXT NOT NULL,
    trade_type TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    price INTEGER NOT NULL CHECK (price >= 0),
    stop_loss INTEGER CHECK (stop_loss IS NULL OR stop_loss >= 0),
    pnl TEXT,
    note TEXT
);

CREATE TABLE IF NOT EXISTS stock_analysis_reviews (
    id INTEGER PRIMARY KEY,
    ticker TEXT NOT NULL REFERENCES stocks(ticker),
    prior_report_path TEXT NOT NULL,
    review_timestamp TEXT NOT NULL,
    evaluation_window TEXT,
    prior_strategy_mode TEXT,
    prior_recommendation TEXT,
    prior_levels TEXT,
    trigger_result TEXT,
    stop_target_order TEXT,
    return_mfe_mae TEXT,
    relative_return TEXT,
    outcome_class TEXT NOT NULL CHECK (outcome_class IN ('CORRECT', 'PARTIAL', 'WRONG', 'UNRESOLVED')),
    process_grade TEXT NOT NULL CHECK (process_grade IN ('GOOD', 'MIXED', 'POOR', 'N/A')),
    correct_items TEXT,
    gaps TEXT,
    error_tags TEXT NOT NULL DEFAULT '[]',
    explanation TEXT,
    ticker_lesson TEXT,
    next_analysis_change TEXT,
    shared_lesson_candidate TEXT,
    payload_json TEXT NOT NULL DEFAULT '{}',
    idempotency_key TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_stock_analysis_reviews_ticker_created_at
ON stock_analysis_reviews(ticker, created_at DESC);

CREATE TABLE IF NOT EXISTS stock_analysis_lessons (
    id INTEGER PRIMARY KEY,
    scope TEXT NOT NULL CHECK (scope IN ('ticker', 'shared')),
    ticker TEXT REFERENCES stocks(ticker),
    status TEXT NOT NULL DEFAULT 'candidate' CHECK (status IN ('candidate', 'validated', 'rejected')),
    severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high')),
    lesson TEXT NOT NULL,
    evidence_count INTEGER NOT NULL DEFAULT 1 CHECK (evidence_count >= 1),
    evidence_json TEXT NOT NULL DEFAULT '[]',
    idempotency_key TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_stock_analysis_lessons_ticker_status
ON stock_analysis_lessons(ticker, status);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id INTEGER PRIMARY KEY,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    ticker TEXT,
    before_json TEXT,
    after_json TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_admin_audit_logs_created_at ON admin_audit_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS journal_entry_plans (
    id INTEGER PRIMARY KEY,
    ticker TEXT NOT NULL REFERENCES journals(ticker) ON DELETE CASCADE,
    plan_order INTEGER NOT NULL CHECK (plan_order > 0),
    condition TEXT NOT NULL,
    entry_text TEXT NOT NULL,
    stop_loss_action TEXT,
    target_text TEXT,
    UNIQUE (ticker, plan_order)
);

CREATE TABLE IF NOT EXISTS journal_positions (
    ticker TEXT PRIMARY KEY REFERENCES journals(ticker) ON DELETE CASCADE,
    status TEXT NOT NULL,
    quantity INTEGER CHECK (quantity IS NULL OR quantity >= 0),
    avg_cost INTEGER CHECK (avg_cost IS NULL OR avg_cost >= 0),
    entry_date TEXT,
    invested_amount INTEGER CHECK (invested_amount IS NULL OR invested_amount >= 0)
);

CREATE TABLE IF NOT EXISTS journal_theses (
    id INTEGER PRIMARY KEY,
    ticker TEXT NOT NULL REFERENCES journals(ticker) ON DELETE CASCADE,
    side TEXT NOT NULL CHECK (side IN ('bull', 'bear')),
    item_order INTEGER NOT NULL CHECK (item_order > 0),
    content TEXT NOT NULL,
    UNIQUE (ticker, side, item_order)
);

CREATE TABLE IF NOT EXISTS blog_posts (
    id INTEGER PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    cover_image_url TEXT,
    cover_image_alt TEXT,
    content TEXT NOT NULL,
    category TEXT NOT NULL,
    tags TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL CHECK (status IN ('draft', 'published')),
    published_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS portfolio_content (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    hero_eyebrow TEXT NOT NULL,
    hero_title TEXT NOT NULL,
    hero_intro TEXT NOT NULL,
    hero_location TEXT NOT NULL,
    hero_experience TEXT NOT NULL,
    about_title TEXT NOT NULL,
    about_body TEXT NOT NULL,
    github_url TEXT NOT NULL,
    studio_title TEXT NOT NULL,
    studio_intro TEXT NOT NULL,
    offers TEXT NOT NULL,
    contact_title TEXT NOT NULL,
    contact_intro TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    skills TEXT NOT NULL,
    projects TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS service_leads (
    id INTEGER PRIMARY KEY,
    source TEXT NOT NULL,
    channel TEXT NOT NULL DEFAULT 'form',
    business_name TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    preferred_date TEXT,
    follow_up_at TEXT,
    package_name TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'proposal_sent', 'booked', 'closed')),
    admin_note TEXT,
    job_stage TEXT CHECK (job_stage IS NULL OR job_stage IN ('awaiting_files', 'editing', 'review', 'revision', 'delivered', 'paid')),
    quoted_amount INTEGER CHECK (quoted_amount IS NULL OR quoted_amount >= 0),
    quote_currency TEXT,
    deadline_at TEXT,
    file_url TEXT,
    delivery_url TEXT,
    revision_count INTEGER NOT NULL DEFAULT 0 CHECK (revision_count >= 0),
    paid_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS service_lead_activities (
    id INTEGER PRIMARY KEY,
    lead_id INTEGER NOT NULL,
    activity_type TEXT NOT NULL DEFAULT 'note',
    note TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (lead_id) REFERENCES service_leads(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS cleaning_shifts (
    id INTEGER PRIMARY KEY,
    work_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    break_minutes INTEGER NOT NULL DEFAULT 0 CHECK (break_minutes >= 0),
    address TEXT NOT NULL,
    hourly_rate NUMERIC NOT NULL CHECK (hourly_rate >= 0),
    worked_hours NUMERIC NOT NULL CHECK (worked_hours >= 0),
    gross_amount NUMERIC NOT NULL CHECK (gross_amount >= 0),
    note TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_cleaning_shifts_work_date
ON cleaning_shifts(work_date DESC);

CREATE TABLE IF NOT EXISTS weekly_payments (
    id INTEGER PRIMARY KEY,
    week_start TEXT NOT NULL UNIQUE,
    received_amount NUMERIC NOT NULL CHECK (received_amount >= 0),
    paid_at TEXT NOT NULL,
    payment_method TEXT,
    note TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS money_wallets (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    wallet_type TEXT NOT NULL DEFAULT 'bank',
    currency TEXT NOT NULL CHECK (currency IN ('AUD', 'VND')),
    opening_balance NUMERIC NOT NULL DEFAULT 0 CHECK (opening_balance >= 0),
    is_tax_reserve INTEGER NOT NULL DEFAULT 0,
    include_in_total INTEGER NOT NULL DEFAULT 1,
    archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS money_categories (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    category_type TEXT NOT NULL CHECK (category_type IN ('income', 'expense')),
    parent_id INTEGER REFERENCES money_categories(id) ON DELETE RESTRICT,
    color TEXT,
    icon TEXT,
    is_system INTEGER NOT NULL DEFAULT 0,
    archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (category_type, name, parent_id)
);

CREATE TABLE IF NOT EXISTS money_transactions (
    id INTEGER PRIMARY KEY,
    transaction_date TEXT NOT NULL,
    transaction_type TEXT NOT NULL CHECK (transaction_type IN ('expense', 'income', 'transfer', 'adjustment')),
    amount NUMERIC NOT NULL CHECK (amount >= 0),
    currency TEXT NOT NULL CHECK (currency IN ('AUD', 'VND')),
    wallet_id INTEGER NOT NULL REFERENCES money_wallets(id) ON DELETE RESTRICT,
    to_wallet_id INTEGER REFERENCES money_wallets(id) ON DELETE RESTRICT,
    category_id INTEGER REFERENCES money_categories(id) ON DELETE RESTRICT,
    merchant TEXT,
    note TEXT,
    status TEXT NOT NULL DEFAULT 'cleared' CHECK (status IN ('planned', 'cleared', 'reconciled')),
    source_type TEXT,
    source_id TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (source_type, source_id)
);

CREATE INDEX IF NOT EXISTS ix_money_transactions_date ON money_transactions(transaction_date DESC);
CREATE INDEX IF NOT EXISTS ix_money_transactions_wallet ON money_transactions(wallet_id);
CREATE INDEX IF NOT EXISTS ix_money_categories_parent ON money_categories(parent_id);
CREATE INDEX IF NOT EXISTS ix_money_transactions_currency_date ON money_transactions(currency, transaction_date);
CREATE INDEX IF NOT EXISTS ix_money_transactions_category ON money_transactions(category_id);
CREATE INDEX IF NOT EXISTS ix_money_transactions_to_wallet ON money_transactions(to_wallet_id);
CREATE INDEX IF NOT EXISTS ix_money_wallets_currency ON money_wallets(currency);
CREATE INDEX IF NOT EXISTS ix_money_categories_type_archived ON money_categories(category_type, archived_at);

CREATE TABLE IF NOT EXISTS money_loans (
    id INTEGER PRIMARY KEY,
    direction TEXT NOT NULL CHECK (direction IN ('receivable', 'payable')),
    counterparty TEXT NOT NULL,
    principal_amount NUMERIC NOT NULL CHECK (principal_amount > 0),
    currency TEXT NOT NULL CHECK (currency IN ('AUD', 'VND')),
    start_date TEXT NOT NULL,
    due_date TEXT,
    interest_rate NUMERIC,
    note TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'settled', 'overdue', 'cancelled')),
    initial_transaction_id INTEGER REFERENCES money_transactions(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS money_loan_payments (
    id INTEGER PRIMARY KEY,
    loan_id INTEGER NOT NULL REFERENCES money_loans(id) ON DELETE RESTRICT,
    payment_date TEXT NOT NULL,
    principal_amount NUMERIC NOT NULL DEFAULT 0 CHECK (principal_amount >= 0),
    interest_amount NUMERIC NOT NULL DEFAULT 0 CHECK (interest_amount >= 0),
    wallet_id INTEGER NOT NULL REFERENCES money_wallets(id) ON DELETE RESTRICT,
    transaction_id INTEGER REFERENCES money_transactions(id) ON DELETE RESTRICT,
    note TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_money_loans_status_due_date ON money_loans(status, due_date);
CREATE INDEX IF NOT EXISTS ix_money_loan_payments_loan ON money_loan_payments(loan_id);

CREATE TABLE IF NOT EXISTS people (
    id INTEGER PRIMARY KEY,
    full_name TEXT NOT NULL,
    preferred_name TEXT,
    first_name TEXT,
    last_name TEXT,
    email TEXT,
    phone TEXT,
    birthday TEXT,
    birthday_lunar TEXT,
    anniversary_date TEXT,
    anniversary_lunar TEXT,
    death_date TEXT,
    death_lunar TEXT,
    date_reminders_enabled INTEGER NOT NULL DEFAULT 1,
    pronouns TEXT,
    relationship TEXT,
    organization TEXT,
    job_title TEXT,
    address TEXT,
    avatar_url TEXT,
    website_url TEXT,
    notes TEXT,
    page_content_json TEXT NOT NULL DEFAULT '[]',
    tags_json TEXT NOT NULL DEFAULT '[]',
    archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_people_full_name ON people(full_name);

CREATE TABLE IF NOT EXISTS people_custom_fields (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    field_key TEXT NOT NULL UNIQUE,
    field_type TEXT NOT NULL CHECK (field_type IN ('text', 'number', 'date', 'datetime', 'checkbox', 'select', 'multi_select', 'person', 'currency', 'url')),
    config_json TEXT NOT NULL DEFAULT '{}',
    position INTEGER NOT NULL DEFAULT 0,
    archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS people_custom_field_values (
    person_id INTEGER NOT NULL,
    field_id INTEGER NOT NULL,
    value_json TEXT NOT NULL DEFAULT 'null',
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (person_id, field_id),
    FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE,
    FOREIGN KEY (field_id) REFERENCES people_custom_fields(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS person_entity_links (
    id INTEGER PRIMARY KEY,
    person_id INTEGER NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    relationship TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE,
    UNIQUE (person_id, entity_type, entity_id, relationship)
);

CREATE INDEX IF NOT EXISTS ix_person_entity_links_person ON person_entity_links(person_id, entity_type);

CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, legal_name TEXT, company_type TEXT, industry TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('prospect', 'active', 'inactive', 'former')),
    website_url TEXT, email TEXT, phone TEXT, tax_id TEXT, registration_number TEXT, country TEXT, address TEXT,
    employee_count INTEGER CHECK (employee_count IS NULL OR employee_count >= 0), description TEXT, notes TEXT,
    tags_json TEXT NOT NULL DEFAULT '[]', archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_companies_name ON companies(name);

CREATE TABLE IF NOT EXISTS company_people (
    company_id INTEGER NOT NULL, person_id INTEGER NOT NULL, role TEXT NOT NULL DEFAULT 'member', department TEXT,
    is_primary INTEGER NOT NULL DEFAULT 0, start_date TEXT, end_date TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (company_id, person_id),
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, code TEXT, description TEXT,
    status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('idea', 'planned', 'active', 'on_hold', 'completed', 'cancelled')),
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('urgent', 'high', 'medium', 'low', 'none')),
    company_id INTEGER, owner_person_id INTEGER, start_date TEXT, due_date TEXT, completed_at TEXT,
    budget_amount NUMERIC CHECK (budget_amount IS NULL OR budget_amount >= 0), budget_currency TEXT NOT NULL DEFAULT 'AUD',
    progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
    repository_url TEXT, document_url TEXT, notes TEXT, tags_json TEXT NOT NULL DEFAULT '[]', archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL,
    FOREIGN KEY (owner_person_id) REFERENCES people(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS ix_projects_company_id ON projects(company_id);
CREATE INDEX IF NOT EXISTS ix_projects_owner_person_id ON projects(owner_person_id);

CREATE TABLE IF NOT EXISTS project_people (
    project_id INTEGER NOT NULL, person_id INTEGER NOT NULL, role TEXT NOT NULL DEFAULT 'member',
    is_primary INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (project_id, person_id),
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS entity_custom_fields (
    id INTEGER PRIMARY KEY, entity_type TEXT NOT NULL CHECK (entity_type IN ('company', 'project')),
    name TEXT NOT NULL, field_key TEXT NOT NULL,
    field_type TEXT NOT NULL CHECK (field_type IN ('text', 'number', 'date', 'datetime', 'checkbox', 'select', 'multi_select', 'person', 'currency', 'url')),
    config_json TEXT NOT NULL DEFAULT '{}', position INTEGER NOT NULL DEFAULT 0, archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE (entity_type, field_key)
);

CREATE TABLE IF NOT EXISTS entity_custom_field_values (
    entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL, field_id INTEGER NOT NULL,
    value_json TEXT NOT NULL DEFAULT 'null', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (entity_type, entity_id, field_id),
    FOREIGN KEY (field_id) REFERENCES entity_custom_fields(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'inbox' CHECK (status IN ('inbox', 'planned', 'in_progress', 'blocked', 'waiting', 'done', 'cancelled')),
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('urgent', 'high', 'medium', 'low', 'none')),
    project TEXT,
    project_id INTEGER,
    owner TEXT,
    owner_person_id INTEGER,
    planned_date TEXT,
    planned_start_at TEXT,
    due_at TEXT,
    completed_at TEXT,
    estimated_minutes INTEGER CHECK (estimated_minutes IS NULL OR estimated_minutes >= 0),
    actual_minutes INTEGER CHECK (actual_minutes IS NULL OR actual_minutes >= 0),
    progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
    recurrence_rule TEXT,
    parent_task_id INTEGER,
    blocked_reason TEXT,
    tags_json TEXT NOT NULL DEFAULT '[]',
    sort_order INTEGER NOT NULL DEFAULT 0,
    archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_task_id) REFERENCES tasks(id) ON DELETE SET NULL,
    FOREIGN KEY (owner_person_id) REFERENCES people(id) ON DELETE SET NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS ix_tasks_planned_date ON tasks(planned_date);
CREATE INDEX IF NOT EXISTS ix_tasks_due_at ON tasks(due_at);
CREATE INDEX IF NOT EXISTS ix_tasks_status ON tasks(status);

CREATE TABLE IF NOT EXISTS task_checklist_items (
    id INTEGER PRIMARY KEY,
    task_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    is_done INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS task_custom_fields (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    field_key TEXT NOT NULL UNIQUE,
    field_type TEXT NOT NULL CHECK (field_type IN ('text', 'number', 'date', 'datetime', 'checkbox', 'select', 'multi_select', 'person', 'currency', 'url')),
    config_json TEXT NOT NULL DEFAULT '{}',
    is_required INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0,
    archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS task_custom_field_values (
    task_id INTEGER NOT NULL,
    field_id INTEGER NOT NULL,
    value_json TEXT NOT NULL DEFAULT 'null',
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (task_id, field_id),
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
    FOREIGN KEY (field_id) REFERENCES task_custom_fields(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS task_activities (
    id INTEGER PRIMARY KEY,
    task_id INTEGER NOT NULL,
    action TEXT NOT NULL,
    field_name TEXT,
    before_json TEXT,
    after_json TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS food_ingredients (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT,
    unit TEXT NOT NULL DEFAULT 'g',
    calories_per_100g NUMERIC NOT NULL DEFAULT 0 CHECK (calories_per_100g >= 0),
    protein_per_100g NUMERIC NOT NULL DEFAULT 0 CHECK (protein_per_100g >= 0),
    carbs_per_100g NUMERIC NOT NULL DEFAULT 0 CHECK (carbs_per_100g >= 0),
    fat_per_100g NUMERIC NOT NULL DEFAULT 0 CHECK (fat_per_100g >= 0),
    notes TEXT,
    archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_food_ingredients_name ON food_ingredients(name);

CREATE TABLE IF NOT EXISTS food_recipes (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    image_url TEXT,
    description TEXT,
    cuisine TEXT,
    meal_type TEXT,
    servings INTEGER NOT NULL DEFAULT 1 CHECK (servings > 0),
    prep_minutes INTEGER CHECK (prep_minutes IS NULL OR prep_minutes >= 0),
    cook_minutes INTEGER CHECK (cook_minutes IS NULL OR cook_minutes >= 0),
    instructions TEXT,
    tags_json TEXT NOT NULL DEFAULT '[]',
    archived_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_food_recipes_name ON food_recipes(name);

CREATE TABLE IF NOT EXISTS food_recipe_ingredients (
    recipe_id INTEGER NOT NULL,
    ingredient_id INTEGER NOT NULL,
    quantity NUMERIC NOT NULL CHECK (quantity > 0),
    unit TEXT NOT NULL DEFAULT 'g',
    is_optional INTEGER NOT NULL DEFAULT 0,
    note TEXT,
    PRIMARY KEY (recipe_id, ingredient_id),
    FOREIGN KEY (recipe_id) REFERENCES food_recipes(id) ON DELETE CASCADE,
    FOREIGN KEY (ingredient_id) REFERENCES food_ingredients(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS ix_food_recipe_ingredients_ingredient ON food_recipe_ingredients(ingredient_id);
