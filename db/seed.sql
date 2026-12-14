-- PayAssured Smart IT Asset & Subscription Management System
-- Fictional Sample Seed Data (MySQL 8.0+)
-- NOTE: All users, employees, serial numbers, and subscription costs are illustrative.

USE payassured_itam;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE asset_assignment_history;
TRUNCATE TABLE subscription_renewal_history;
TRUNCATE TABLE budget_settings;
TRUNCATE TABLE assets;
TRUNCATE TABLE subscriptions;
TRUNCATE TABLE employees;
TRUNCATE TABLE users;
SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================
-- Seed Demo Users (Bonus: Auth & RBAC)
-- Demo passwords (local evaluation only):
--   admin@payassured.demo   -> Admin@123
--   manager@payassured.demo -> Manager@123
--   viewer@payassured.demo  -> Viewer@123
-- ============================================================
INSERT INTO users (full_name, email, password_hash, role, is_active) VALUES
('IT Administrator', 'admin@payassured.demo',   '$2b$12$UpazLV7Zl5fIXgtUTFW0eOKv3CVd2.ahL2w0lA5xpM0laezR1LgzO', 'admin',   TRUE),
('IT Asset Manager', 'manager@payassured.demo', '$2b$12$LN.o5nRlCNROSlV1Fvq07Opsho3JCTEOoZanBaAdUp0eBDAOBYcf.', 'manager', TRUE),
('Finance Viewer',   'viewer@payassured.demo',  '$2b$12$fiTApXebHwaC8raFM177HuHjmH3gQM/jlcOfFyDWC6kXqur36C9LC', 'viewer',  TRUE);

-- ============================================================
-- Seed Employees (6 fictional records: 5 Active, 1 Inactive)
-- ============================================================
INSERT INTO employees (employee_id, employee_name, email, department, employment_status) VALUES
('EMP-1001', 'Aarav Sharma',    'aarav.sharma@example.com',    'Engineering', 'Active'),
('EMP-1002', 'Priya Nair',      'priya.nair@example.com',      'Engineering', 'Active'),
('EMP-1003', 'Rohan Kulkarni',  'rohan.kulkarni@example.com',  'Product',     'Active'),
('EMP-1004', 'Sneha Reddy',     'sneha.reddy@example.com',     'Design',      'Active'),
('EMP-1005', 'Vikram Mehta',    'vikram.mehta@example.com',    'Finance',     'Active'),
('EMP-1006', 'Kavya Deshmukh',  'kavya.deshmukh@example.com',  'Operations',  'Inactive');

-- ============================================================
-- Seed IT Assets (12 records covering all categories & statuses)
-- ============================================================
INSERT INTO assets (
    asset_code, asset_name, asset_category, brand, model, serial_number,
    purchase_date, purchase_price, warranty_expiry_date, asset_status,
    assigned_employee_id, notes
) VALUES
('AST-2001', 'MacBook Pro 14"',          'Laptop',               'Apple',    'MacBook Pro M3 Pro',   'SN-MBP-849201', '2024-01-05', 189900.00, '2027-01-05', 'Assigned',          1, 'Primary backend development laptop. Warranty expiring soon.'),
('AST-2002', 'Dell XPS 15',              'Laptop',               'Dell',     'XPS 15 9530',          'SN-DXP-732910', '2024-03-12', 142500.00, '2027-03-12', 'Assigned',          2, 'Frontend engineering workstation.'),
('AST-2003', 'ThinkPad X1 Carbon Gen 11','Laptop',               'Lenovo',   'X1 Carbon Gen 11',     'SN-TPX-554120', '2025-06-18', 128000.00, '2028-06-18', 'Available',         NULL, 'Ready for onboarding new engineering hires.'),
('AST-2004', 'iMac 24" M3',              'Desktop',              'Apple',    'iMac 24-inch',         'SN-IMC-992014', '2024-02-20', 154900.00, '2027-02-20', 'Assigned',          4, 'UI/UX design studio desktop.'),
('AST-2005', 'HP EliteDesk 800 G9',      'Desktop',              'HP',       'EliteDesk 800 G9',     'SN-HPE-310482', '2023-12-28', 78500.00,  '2026-12-28', 'Available',         NULL, 'Spare office desktop; warranty expiring this month.'),
('AST-2006', 'iPhone 15 Pro',            'Mobile Phone',         'Apple',    'iPhone 15 Pro 256GB',  'SN-IPH-441982', '2024-09-10', 134900.00, '2027-09-10', 'Assigned',          3, 'QA & product testing device.'),
('AST-2007', 'Samsung Galaxy S24',       'Mobile Phone',         'Samsung',  'Galaxy S24 5G',        'SN-SGS-663201', '2025-01-15', 79999.00,  '2027-01-15', 'Under Maintenance', NULL, 'Battery replacement in progress at authorized service center.'),
('AST-2008', 'Dell UltraSharp 27" 4K',   'Monitor',              'Dell',     'U2723QE',              'SN-DUL-118293', '2024-01-02', 54000.00,  '2027-01-02', 'Assigned',          1, 'External 4K display paired with AST-2001. Warranty expiring soon.'),
('AST-2009', 'LG UltraWide 34"',         'Monitor',              'LG',       '34WN80C-B',            'SN-LGU-778231', '2025-04-05', 46500.00,  '2028-04-05', 'Available',         NULL, 'Stored in Bengaluru IT cabinet.'),
('AST-2010', 'Ubiquiti UniFi Dream Pro', 'Networking Equipment', 'Ubiquiti', 'UDM-Pro',              'SN-UDM-209384', '2023-12-22', 42000.00,  '2026-12-22', 'Assigned',          5, 'Core office gateway managed by Finance/IT. Warranty expiring soon.'),
('AST-2011', 'Logitech MX Master 3S',    'Accessories',          'Logitech', 'MX Master 3S',         'SN-LMX-501294', '2025-08-14', 9995.00,   '2027-08-14', 'Available',         NULL, 'Brand new spare wireless mouse.'),
('AST-2012', 'APC Back-UPS 1100VA',      'Other',                'APC',      'BX1100C-IN',           'SN-APC-881203', '2021-10-10', 8200.00,   '2023-10-10', 'Retired',           NULL, 'Decommissioned due to degraded battery capacity.');

-- ============================================================
-- Seed Asset Assignment History
-- ============================================================
INSERT INTO asset_assignment_history (asset_id, employee_id, action, performed_by_user_id, notes) VALUES
(1, 1, 'Assigned',   1, 'Initial onboarding laptop issuance.'),
(2, 2, 'Assigned',   1, 'Assigned for frontend development.'),
(4, 4, 'Assigned',   2, 'Design workstation setup.'),
(6, 3, 'Assigned',   2, 'Mobile QA device handoff.'),
(8, 1, 'Assigned',   1, 'Paired external 4K monitor.'),
(10, 5, 'Assigned',  1, 'Assigned network admin responsibility.'),
(3, 6, 'Assigned',   1, 'Previously issued to Operations.'),
(3, 6, 'Unassigned', 1, 'Returned upon employee offboarding.');

-- ============================================================
-- Seed Software Subscriptions (9 records)
-- ============================================================
INSERT INTO subscriptions (
    subscription_name, service_provider, subscription_category,
    subscription_cost, billing_cycle, subscription_start_date, next_renewal_date,
    total_licenses, used_licenses, subscription_status, auto_renewal, notes
) VALUES
('Google Workspace Business', 'Google',      'Productivity Software',  10000.00, 'Monthly',     '2025-01-01', '2026-12-24', 25, 22, 'Active',    TRUE,  'Corporate email, Drive, and Meet for all teams.'),
('GitHub Team',               'GitHub',      'Developer Tools',        24000.00, 'Yearly',      '2025-01-05', '2027-01-05', 20, 12, 'Active',    TRUE,  'Source control and CI/CD workflows.'),
('AWS Cloud Hosting',         'Amazon Web Services', 'Cloud Infrastructure', 30000.00, 'Quarterly', '2025-01-01', '2027-01-01', 10, 9, 'Active',  TRUE,  'Production EC2, RDS, and S3 infrastructure.'),
('OpenAI API Credits',        'OpenAI',      'Artificial Intelligence', 18000.00, 'Monthly',    '2025-06-18', '2026-12-18', 10, 4, 'Active',    TRUE,  'Internal AI assistant & OCR experimentation (underutilized).'),
('Slack Pro',                 'Salesforce',  'Communication',          15000.00, 'Half-Yearly', '2025-01-10', '2027-01-10', 30, 11, 'Active',    FALSE, 'Team messaging. Several unused seats after team consolidation.'),
('Figma Organization',        'Figma',       'Productivity Software',  12000.00, 'Monthly',     '2025-03-15', '2027-01-15', 8,  3, 'Active',    TRUE,  'Design collaboration tool — review seat allocation.'),
('Cloudflare Pro & Domains',  'Cloudflare',  'Domain and Hosting',     18000.00, 'Yearly',      '2025-05-01', '2027-05-01', 5,  5, 'Active',    TRUE,  'DNS, SSL, and WAF for company domains.'),
('1Password Business',        '1Password',   'Security',               9600.00,  'Yearly',      '2024-08-01', '2025-08-01', 15, 10, 'Expired',  FALSE, 'Replaced by centralized SSO vault; pending archive.'),
('Legacy Jira Server',        'Atlassian',   'Developer Tools',        14000.00, 'Quarterly',   '2024-04-01', '2025-04-01', 20, 0, 'Cancelled', FALSE, 'Migrated to lightweight issue tracker.');

-- ============================================================
-- Seed Subscription Renewal History
-- ============================================================
INSERT INTO subscription_renewal_history (
    subscription_id, previous_renewal_date, new_renewal_date,
    cost_at_renewal, billing_cycle, renewed_by_user_id
) VALUES
(1, '2026-11-24', '2026-12-24', 10000.00, 'Monthly',     1),
(2, '2026-01-05', '2027-01-05', 24000.00, 'Yearly',      1),
(3, '2026-10-01', '2027-01-01', 30000.00, 'Quarterly',   2),
(5, '2026-07-10', '2027-01-10', 15000.00, 'Half-Yearly', 2);

-- ============================================================
-- Seed Default Monthly Technology Budget
-- ============================================================
INSERT INTO budget_settings (monthly_budget_inr, notes, updated_by_user_id) VALUES
(50000.00, 'FY 2026-27 target monthly software & cloud subscription budget.', 1);
