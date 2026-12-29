-- Grihalaxmi Agro Center: new database with data from data.json.
-- No user accounts, so the website shows the setup screen for a new Owner.
-- Stops with an error if grihalaxmi_v2 already exists (nothing is overwritten).
CREATE DATABASE grihalaxmi_v2 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE grihalaxmi_v2;

CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  username VARCHAR(60) NOT NULL,
  role ENUM('OWNER','MANAGER','STAFF','BILLING') NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  password_hash VARCHAR(255) NOT NULL,
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB;

CREATE TABLE retailers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  contact VARCHAR(15) NOT NULL,
  address VARCHAR(100) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE fertilizers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(100) NOT NULL,
  weight VARCHAR(20) NOT NULL,
  combination VARCHAR(30) NOT NULL,
  reorder_level INT UNSIGNED NOT NULL DEFAULT 100,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  UNIQUE KEY uq_fertilizers_code (code)
) ENGINE=InnoDB AUTO_INCREMENT=101;

CREATE TABLE inward (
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

CREATE TABLE outward (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(60) NOT NULL,
  vehicle VARCHAR(30) NOT NULL,
  out_date DATE NOT NULL,
  retailer_id INT UNSIGNED NOT NULL,
  UNIQUE KEY uq_outward_reference (reference),
  CONSTRAINT fk_outward_retailer FOREIGN KEY (retailer_id) REFERENCES retailers(id)
) ENGINE=InnoDB;

CREATE TABLE outward_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  outward_id INT UNSIGNED NOT NULL,
  fertilizer_id INT UNSIGNED NOT NULL,
  qty INT UNSIGNED NOT NULL,
  CONSTRAINT fk_oi_outward FOREIGN KEY (outward_id) REFERENCES outward(id) ON DELETE CASCADE,
  CONSTRAINT fk_oi_fert FOREIGN KEY (fertilizer_id) REFERENCES fertilizers(id)
) ENGINE=InnoDB;

CREATE TABLE bills (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  bill_date DATE NOT NULL,
  total DECIMAL(14,2) NOT NULL,
  outward_id INT UNSIGNED NULL,
  UNIQUE KEY uq_bills_outward (outward_id),
  CONSTRAINT fk_bills_outward FOREIGN KEY (outward_id) REFERENCES outward(id)
) ENGINE=InnoDB AUTO_INCREMENT=1001;

CREATE TABLE bill_items (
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

CREATE TABLE history (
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

INSERT INTO retailers (id, name, contact, address) VALUES
(1,'Shree Agro Traders','9876543210','Hubballi'),
(2,'Kisan Fertilizers','9876543211','Dharwad'),
(3,'Balaji Agro Center','9876543212','Belagavi'),
(4,'Ganesh Traders','9876543213','Haveri'),
(5,'Ravi Agro Center','9876543214','Gadag'),
(6,'Sai Krupa Fertilizers','9876543215','Bagalkot'),
(7,'Vijay Agro Traders','9876543216','Koppal'),
(8,'Basaveshwar Agro Center','9876543217','Vijayapura'),
(9,'Om Sai Fertilizers','9876543218','Ranebennur'),
(10,'Shiv Agro Traders','9876543219','Davanagere');

INSERT INTO fertilizers (id, code, name, weight, combination, reorder_level, stock) VALUES
(101,'MDH-DAP','Mahadhan DAP (Chetak)','50 kg','18:46:0',100,200),
(102,'MDH-102626','Mahadhan 10:26:26','50 kg','10:26:26',100,150),
(103,'MDH-123216','Mahadhan 12:32:16','50 kg','12:32:16',100,210),
(104,'MDH-161616','Mahadhan 16:16:16','50 kg','16:16:16',100,120),
(105,'MDH-2020013','Mahadhan 20:20:0:13','50 kg','20:20:0:13',100,90),
(106,'MDH-MOP','Mahadhan MOP (Potash)','50 kg','0:0:60',100,175),
(107,'MDH-UREA','Mahadhan Urea','45 kg','46:0:0',100,150),
(108,'MDH-SSP','Mahadhan SSP','50 kg','0:16:0',100,60),
(109,'MDH-143514','Mahadhan 14:35:14','50 kg','14:35:14',100,140),
(110,'MDH-191919','Mahadhan 19:19:19','25 kg','19:19:19',100,80);

INSERT INTO inward (id, invoice, vehicle, received_date, fertilizer_id, received, unloaded, status, confirmed_at) VALUES
(1,'123','420','2026-12-14',103,43,23,'CONFIRMED','2026-12-14 13:19:00'),
(2,'567','KA 25 B 8869','2026-12-14',106,100,100,'CONFIRMED','2026-12-14 12:39:00'),
(3,'10000098','KA 63 ED 7977','2026-12-14',108,70,70,'CONFIRMED','2026-12-14 12:44:00'),
(4,'2345','KA 48 J 6319','2026-12-14',102,300,200,'CONFIRMED','2026-12-14 14:11:00'),
(5,'88764','KA63EB2464','2026-12-14',108,100,100,'CONFIRMED','2026-12-14 14:05:00'),
(6,'9872','KA 02 J 6356','2026-12-14',102,10,10,'CONFIRMED','2026-12-14 14:32:00'),
(7,'9872','KA 02 J 6356','2026-12-14',103,17,17,'CONFIRMED','2026-12-14 14:32:00');

INSERT INTO outward (id, reference, vehicle, out_date, retailer_id) VALUES
(1,'234567','KA 25 B 8869','2026-12-14',1),
(2,'3645','KA 63 ED 7977','2026-12-14',3),
(3,'3649','KA 25 B 8869','2026-12-14',2),
(4,'3479','KA63EB2446','2026-12-14',6),
(5,'4568','KA 49 J 2681','2026-12-14',3),
(6,'6783','KA 40 J 6319','2026-12-14',4),
(7,'90909','KA 45 J 6319','2026-12-14',8);

INSERT INTO outward_items (outward_id, fertilizer_id, qty) VALUES
(1,107,50),(2,108,130),(3,110,20),(4,108,40),(4,107,50),(5,102,100),(6,102,100),(7,102,10),(7,103,10);

INSERT INTO bills (id, bill_date, total, outward_id) VALUES
(1001,'2026-12-01',13500,NULL),
(1002,'2026-12-02',18150,NULL),
(1003,'2026-12-03',10272,NULL),
(1004,'2026-12-04',9000,NULL),
(1005,'2026-12-05',13000,NULL),
(1006,'2026-12-06',8555,NULL),
(1007,'2026-12-07',9200,NULL),
(1008,'2026-12-08',6840,NULL),
(1009,'2026-12-09',17120,NULL),
(1010,'2026-12-10',10800,NULL),
(1011,'2026-12-14',46000,1),
(1012,'2026-12-14',148200,2),
(1013,'2026-12-14',54000,3),
(1014,'2026-12-14',46440,4),
(1015,'2026-12-14',163350,5),
(1016,'2026-12-14',33455,7);

INSERT INTO bill_items (bill_id, fertilizer_id, qty, rate, amount, retailer_id) VALUES
(1001,101,10,1350,13500,1),
(1002,102,10,1815,18150,2),
(1003,103,6,1712,10272,3),
(1004,104,5,1800,9000,4),
(1005,105,10,1300,13000,5),
(1006,106,5,1711,8555,6),
(1007,107,10,920,9200,7),
(1008,108,6,1140,6840,8),
(1009,109,10,1712,17120,9),
(1010,110,4,2700,10800,10),
(1011,107,50,920,46000,1),
(1012,108,130,1140,148200,3),
(1013,110,20,2700,54000,2),
(1014,108,40,126,5040,6),
(1014,107,50,828,41400,6),
(1015,102,100,1633.5,163350,3),
(1016,102,10,1633.5,16335,8),
(1016,103,10,1712,17120,8);

INSERT INTO history (id, fertilizer_id, type, reference, vehicle, qty_in, qty_out, created_at, user_id) VALUES
(1,101,'OPENING','Opening stock',NULL,200,0,'2026-12-14 11:08:00',NULL),
(2,102,'OPENING','Opening stock',NULL,150,0,'2026-12-14 11:08:00',NULL),
(3,103,'OPENING','Opening stock',NULL,180,0,'2026-12-14 11:08:00',NULL),
(4,104,'OPENING','Opening stock',NULL,120,0,'2026-12-14 11:08:00',NULL),
(5,105,'OPENING','Opening stock',NULL,90,0,'2026-12-14 11:08:00',NULL),
(6,106,'OPENING','Opening stock',NULL,75,0,'2026-12-14 11:08:00',NULL),
(7,107,'OPENING','Opening stock',NULL,250,0,'2026-12-14 11:08:00',NULL),
(8,108,'OPENING','Opening stock',NULL,60,0,'2026-12-14 11:08:00',NULL),
(9,109,'OPENING','Opening stock',NULL,140,0,'2026-12-14 11:08:00',NULL),
(10,110,'OPENING','Opening stock',NULL,100,0,'2026-12-14 11:08:00',NULL),
(11,106,'INWARD','567','KA 25 B 8869',100,0,'2026-12-14 12:39:00',NULL),
(12,107,'OUTWARD','234567','KA 25 B 8869',0,50,'2026-12-14 12:40:00',NULL),
(13,108,'INWARD','10000098','KA 63 ED 7977',70,0,'2026-12-14 12:44:00',NULL),
(14,108,'OUTWARD','3645','KA 63 ED 7977',0,130,'2026-12-14 12:45:00',NULL),
(15,103,'INWARD','123','420',23,0,'2026-12-14 13:19:00',NULL),
(16,110,'OUTWARD','3649','KA 25 B 8869',0,20,'2026-12-14 13:21:00',NULL),
(17,108,'INWARD','88764','KA63EB2464',100,0,'2026-12-14 14:05:00',NULL),
(18,108,'OUTWARD','3479','KA63EB2446',0,40,'2026-12-14 14:07:00',NULL),
(19,107,'OUTWARD','3479','KA63EB2446',0,50,'2026-12-14 14:07:00',NULL),
(20,102,'INWARD','2345','KA 48 J 6319',200,0,'2026-12-14 14:11:00',NULL),
(21,102,'OUTWARD','4568','KA 49 J 2681',0,100,'2026-12-14 14:13:00',NULL),
(22,102,'OUTWARD','6783','KA 40 J 6319',0,100,'2026-12-14 14:27:00',NULL),
(23,103,'INWARD','9872','KA 02 J 6356',17,0,'2026-12-14 14:32:00',NULL),
(24,102,'INWARD','9872','KA 02 J 6356',10,0,'2026-12-14 14:32:00',NULL),
(25,102,'OUTWARD','90909','KA 45 J 6319',0,10,'2026-12-14 14:35:00',NULL),
(26,103,'OUTWARD','90909','KA 45 J 6319',0,10,'2026-12-14 14:35:00',NULL);
