-- Grihalaxmi Agro Center - MySQL schema (MySQL 8+ / MariaDB 10.5+)
CREATE DATABASE IF NOT EXISTS grihalaxmi CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE grihalaxmi;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  username VARCHAR(60) NOT NULL,
  role ENUM('OWNER','MANAGER','STAFF','BILLING') NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  password_hash VARCHAR(255) NOT NULL,
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS retailers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  contact VARCHAR(15) NOT NULL,
  address VARCHAR(100) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS fertilizers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(100) NOT NULL,
  weight VARCHAR(20) NOT NULL,
  combination VARCHAR(30) NOT NULL,
  reorder_level INT UNSIGNED NOT NULL DEFAULT 100,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  UNIQUE KEY uq_fertilizers_code (code)
) ENGINE=InnoDB AUTO_INCREMENT=101;

-- One row per fertilizer line of an incoming vehicle (a vehicle/invoice can have several rows).
CREATE TABLE IF NOT EXISTS inward (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice VARCHAR(60) NOT NULL,
  vehicle VARCHAR(30) NOT NULL,
  received_date DATE NOT NULL,
  fertilizer_id INT UNSIGNED NOT NULL,
  received INT UNSIGNED NOT NULL,
  unloaded INT UNSIGNED NULL,
  status ENUM('PENDING','CONFIRMED') NOT NULL DEFAULT 'PENDING',
  confirmed_at DATETIME NULL,
  KEY ix_inward_invoice (invoice),
  KEY ix_inward_status (status),
  CONSTRAINT fk_inward_fert FOREIGN KEY (fertilizer_id) REFERENCES fertilizers(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS outward (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(60) NOT NULL,
  vehicle VARCHAR(30) NOT NULL,
  out_date DATE NOT NULL,
  retailer_id INT UNSIGNED NOT NULL,
  UNIQUE KEY uq_outward_reference (reference),
  CONSTRAINT fk_outward_retailer FOREIGN KEY (retailer_id) REFERENCES retailers(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS outward_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  outward_id INT UNSIGNED NOT NULL,
  fertilizer_id INT UNSIGNED NOT NULL,
  qty INT UNSIGNED NOT NULL,
  CONSTRAINT fk_oi_outward FOREIGN KEY (outward_id) REFERENCES outward(id) ON DELETE CASCADE,
  CONSTRAINT fk_oi_fert FOREIGN KEY (fertilizer_id) REFERENCES fertilizers(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bills (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  bill_date DATE NOT NULL,
  total DECIMAL(14,2) NOT NULL,
  outward_id INT UNSIGNED NULL,
  UNIQUE KEY uq_bills_outward (outward_id),   -- a dispatch can be billed only once
  CONSTRAINT fk_bills_outward FOREIGN KEY (outward_id) REFERENCES outward(id)
) ENGINE=InnoDB AUTO_INCREMENT=1001;

CREATE TABLE IF NOT EXISTS bill_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  bill_id INT UNSIGNED NOT NULL,
  fertilizer_id INT UNSIGNED NOT NULL,
  qty INT UNSIGNED NOT NULL,
  rate DECIMAL(10,2) NOT NULL,
  amount DECIMAL(14,2) NOT NULL,
  retailer_id INT UNSIGNED NOT NULL,
  CONSTRAINT fk_bi_bill FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE,
  CONSTRAINT fk_bi_fert FOREIGN KEY (fertilizer_id) REFERENCES fertilizers(id),
  CONSTRAINT fk_bi_retailer FOREIGN KEY (retailer_id) REFERENCES retailers(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  fertilizer_id INT UNSIGNED NOT NULL,
  type ENUM('OPENING','INWARD','OUTWARD') NOT NULL,
  reference VARCHAR(60) NOT NULL,
  vehicle VARCHAR(30) NULL,
  qty_in INT UNSIGNED NOT NULL DEFAULT 0,
  qty_out INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  user_id INT UNSIGNED NULL,
  KEY ix_history_created (created_at),
  CONSTRAINT fk_history_fert FOREIGN KEY (fertilizer_id) REFERENCES fertilizers(id),
  CONSTRAINT fk_history_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;
