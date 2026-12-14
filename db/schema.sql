-- PayAssured Smart IT Asset & Subscription Management System
-- Database Schema (MySQL 8.0+) — Includes Bonus Feature Tables

CREATE DATABASE IF NOT EXISTS payassured_itam
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE payassured_itam;

-- ============================================================
-- Table: users (Bonus: Authentication & RBAC)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'manager', 'viewer') NOT NULL DEFAULT 'viewer',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_users_email UNIQUE (email),
    INDEX idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Table: employees
-- ============================================================
CREATE TABLE IF NOT EXISTS employees (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id VARCHAR(50) NOT NULL,
    employee_name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL,
    department VARCHAR(100) NOT NULL,
    employment_status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_employees_employee_id UNIQUE (employee_id),
    CONSTRAINT uq_employees_email UNIQUE (email),
    INDEX idx_employees_department (department),
    INDEX idx_employees_status (employment_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Table: assets
-- ============================================================
CREATE TABLE IF NOT EXISTS assets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    asset_code VARCHAR(50) NOT NULL,
    asset_name VARCHAR(150) NOT NULL,
    asset_category ENUM(
        'Laptop',
        'Desktop',
        'Mobile Phone',
        'Monitor',
        'Networking Equipment',
        'Accessories',
        'Other'
    ) NOT NULL,
    brand VARCHAR(100) NOT NULL,
    model VARCHAR(100) NOT NULL,
    serial_number VARCHAR(100) NOT NULL,
    purchase_date DATE NOT NULL,
    purchase_price DECIMAL(12, 2) NOT NULL,
    warranty_expiry_date DATE NOT NULL,
    asset_status ENUM(
        'Available',
        'Assigned',
        'Under Maintenance',
        'Retired'
    ) NOT NULL DEFAULT 'Available',
    assigned_employee_id INT NULL,
    notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_assets_asset_code UNIQUE (asset_code),
    CONSTRAINT fk_assets_assigned_employee
        FOREIGN KEY (assigned_employee_id) REFERENCES employees(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,
    CONSTRAINT chk_assets_purchase_price CHECK (purchase_price > 0),
    CONSTRAINT chk_assets_warranty_date CHECK (warranty_expiry_date >= purchase_date),
    INDEX idx_assets_category (asset_category),
    INDEX idx_assets_status (asset_status),
    INDEX idx_assets_assigned_employee (assigned_employee_id),
    INDEX idx_assets_warranty_expiry (warranty_expiry_date),
    INDEX idx_assets_purchase_date (purchase_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Table: asset_assignment_history (Bonus: Audit Trail)
-- ============================================================
CREATE TABLE IF NOT EXISTS asset_assignment_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    asset_id INT NOT NULL,
    employee_id INT NULL,
    action ENUM('Assigned', 'Unassigned') NOT NULL,
    performed_by_user_id INT NULL,
    notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_aah_asset
        FOREIGN KEY (asset_id) REFERENCES assets(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_aah_employee
        FOREIGN KEY (employee_id) REFERENCES employees(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,
    CONSTRAINT fk_aah_user
        FOREIGN KEY (performed_by_user_id) REFERENCES users(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,
    INDEX idx_aah_asset_id (asset_id),
    INDEX idx_aah_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Table: subscriptions
-- ============================================================
CREATE TABLE IF NOT EXISTS subscriptions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    subscription_name VARCHAR(150) NOT NULL,
    service_provider VARCHAR(150) NOT NULL,
    subscription_category ENUM(
        'Productivity Software',
        'Cloud Infrastructure',
        'Artificial Intelligence',
        'Developer Tools',
        'Security',
        'Domain and Hosting',
        'Communication',
        'Other'
    ) NOT NULL,
    subscription_cost DECIMAL(12, 2) NOT NULL,
    billing_cycle ENUM('Monthly', 'Quarterly', 'Half-Yearly', 'Yearly') NOT NULL,
    subscription_start_date DATE NOT NULL,
    next_renewal_date DATE NOT NULL,
    total_licenses INT NOT NULL,
    used_licenses INT NOT NULL DEFAULT 0,
    subscription_status ENUM('Active', 'Expired', 'Cancelled') NOT NULL DEFAULT 'Active',
    auto_renewal BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_subs_cost CHECK (subscription_cost > 0),
    CONSTRAINT chk_subs_total_licenses CHECK (total_licenses > 0),
    CONSTRAINT chk_subs_used_licenses CHECK (used_licenses >= 0 AND used_licenses <= total_licenses),
    CONSTRAINT chk_subs_renewal_date CHECK (next_renewal_date >= subscription_start_date),
    INDEX idx_subs_category (subscription_category),
    INDEX idx_subs_status (subscription_status),
    INDEX idx_subs_billing_cycle (billing_cycle),
    INDEX idx_subs_next_renewal (next_renewal_date),
    INDEX idx_subs_provider (service_provider)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Table: subscription_renewal_history (Bonus: Audit Trail)
-- ============================================================
CREATE TABLE IF NOT EXISTS subscription_renewal_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    subscription_id INT NOT NULL,
    previous_renewal_date DATE NOT NULL,
    new_renewal_date DATE NOT NULL,
    cost_at_renewal DECIMAL(12, 2) NOT NULL,
    billing_cycle ENUM('Monthly', 'Quarterly', 'Half-Yearly', 'Yearly') NOT NULL,
    renewed_by_user_id INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_srh_subscription
        FOREIGN KEY (subscription_id) REFERENCES subscriptions(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_srh_user
        FOREIGN KEY (renewed_by_user_id) REFERENCES users(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,
    INDEX idx_srh_subscription_id (subscription_id),
    INDEX idx_srh_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- Table: budget_settings (Bonus: Monthly Tech Budget)
-- ============================================================
CREATE TABLE IF NOT EXISTS budget_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    monthly_budget_inr DECIMAL(12, 2) NOT NULL,
    notes TEXT NULL,
    updated_by_user_id INT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_budget_positive CHECK (monthly_budget_inr > 0),
    CONSTRAINT fk_budget_user
        FOREIGN KEY (updated_by_user_id) REFERENCES users(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
