"""Selenium tests for Grihalaxmi Agro Center (React + Node.js + MySQL).

Starts its own copy of the Node server on port 5099 using a separate database
called grihalaxmi_test (deleted and re-created on every run), so your real data
is never touched. Tests run in order, like one working day.

Put this file in the project folder (next to backend, frontend and database).
Start MySQL, build the website once (cd frontend, npm run build), then:
    python -m pytest test_selenium.py -v
"""
import os
import subprocess
import time
import urllib.request
from pathlib import Path

import pytest
from selenium import webdriver
from selenium.common.exceptions import StaleElementReferenceException
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait

HERE = Path(__file__).resolve().parent
ROOT = HERE if (HERE / "backend").exists() else HERE.parent
BACKEND = ROOT / "backend"
URL = "http://127.0.0.1:5099"
USER, PASSWORD = "owner", "Test@12345"
DAP = "101"  # sample data: Mahadhan DAP, 200 bags
TEST_DB = "grihalaxmi_test"  # this database gets DELETED on every run

# Drops the old test database, using the MySQL login from backend/.env
DROP_DB = f"""
import 'dotenv/config';
import mysql from 'mysql2/promise';
const c = await mysql.createConnection({{
  host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '' }});
await c.query('DROP DATABASE IF EXISTS `{TEST_DB}`');
await c.end();
"""


@pytest.fixture(scope="session")
def server():
    if not (ROOT / "frontend" / "dist" / "index.html").exists():
        pytest.fail("Build the website first: cd frontend, then npm run build")
    env = dict(os.environ, PORT="5099", HOST="127.0.0.1", DB_NAME=TEST_DB)
    for command in (["node", "--input-type=module", "-e", DROP_DB], ["node", "src/initdb.js"]):
        done = subprocess.run(command, cwd=BACKEND, env=env, capture_output=True, text=True)
        if done.returncode:
            pytest.fail("Could not prepare the test database. Is MySQL running?\n" + done.stderr)
    process = subprocess.Popen(["node", "src/server.js"], cwd=BACKEND, env=env,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    for _ in range(50):
        try:
            opener.open(URL + "/api/status", timeout=1)
            break
        except OSError:
            time.sleep(0.2)
    else:
        process.kill()
        pytest.fail("The app did not start.")
    assert process.poll() is None, "Port 5099 is already in use."
    yield
    process.terminate()
    process.wait(timeout=10)


@pytest.fixture(scope="session")
def driver(server):
    edge = os.getenv("BROWSER") == "edge"
    options = webdriver.EdgeOptions() if edge else webdriver.ChromeOptions()
    options.add_argument("--window-size=1366,900")
    # Stop the browser's "change your password" popup from covering the page.
    options.add_experimental_option("prefs", {"credentials_enable_service": False,
                                              "profile.password_manager_enabled": False,
                                              "profile.password_manager_leak_detection": False})
    if os.getenv("HEADLESS") == "1":
        options.add_argument("--headless=new")
    if os.getenv("CHROME_BINARY"):
        options.binary_location = os.getenv("CHROME_BINARY")
    if os.getenv("NO_SANDBOX") == "1":
        options.add_argument("--no-sandbox")
    browser = (webdriver.Edge if edge else webdriver.Chrome)(options=options)
    browser.get(URL)
    yield browser
    browser.quit()


# ---------- helpers ----------
def wait(driver):
    # React redraws the page after each action, so ignore elements that get replaced.
    return WebDriverWait(driver, 10, ignored_exceptions=[StaleElementReferenceException])


def find(driver, css):
    return wait(driver).until(EC.visibility_of_element_located((By.CSS_SELECTOR, css)))


def click(driver, css):
    wait(driver).until(EC.element_to_be_clickable((By.CSS_SELECTOR, css))).click()


def fill(driver, css, value):
    element = find(driver, css)
    # element.clear() does not reliably update React, so select all and delete instead.
    element.send_keys(Keys.CONTROL, "a")
    element.send_keys(Keys.DELETE)
    element.send_keys(str(value))


def choose(driver, css, value):
    Select(find(driver, css)).select_by_value(value)


def has_text(driver, css, expected):
    wait(driver).until(EC.text_to_be_present_in_element((By.CSS_SELECTOR, css), expected))


def open_page(driver, name, title):
    click(driver, f'.nav-item[data-page="{name}"]')
    has_text(driver, "#pageContent h1", title)


def save(driver):
    click(driver, "#saveButton")
    wait(driver).until(EC.invisibility_of_element_located((By.ID, "modalBackdrop")))


def row(driver, text):
    xpath = f"//div[@id='pageContent']//tbody/tr[contains(., '{text}')]"
    return wait(driver).until(EC.visibility_of_element_located((By.XPATH, xpath))).text


def stock_row(driver, name):
    open_page(driver, "inventory", "Godown Inventory")
    return row(driver, name)


def record_outward(driver, reference, bags):
    open_page(driver, "outward", "Loading")
    click(driver, '.page-heading [data-add="outward"]')
    fill(driver, "#f-reference", reference)
    choose(driver, "#f-retailerId", "1")
    fill(driver, "#f-vehicle", "KA25CD5678")
    choose(driver, '#lines [data-field="fertilizerId"]', DAP)
    fill(driver, '#lines [data-field="qty"]', bags)


# ---------- tests ----------
def test_01_create_owner_account(driver):
    fill(driver, "#f-fullName", "Test Owner")
    fill(driver, "#username", USER)
    fill(driver, "#password", PASSWORD)
    click(driver, "#loginButton")  # "Load the sample data" is ticked by default
    has_text(driver, "#pageContent h1", "Good day, Test Owner")


def test_02_logout_and_wrong_password(driver):
    click(driver, "#logout")
    find(driver, "#loginForm")
    # Wait until the screen has switched from "create account" to "sign in".
    wait(driver).until(EC.invisibility_of_element_located((By.ID, "f-fullName")))
    fill(driver, "#username", USER)
    fill(driver, "#password", "wrong-password")
    click(driver, "#loginButton")
    has_text(driver, "#loginError", "Wrong username or password")


def test_03_login(driver):
    fill(driver, "#username", USER)
    fill(driver, "#password", PASSWORD)
    click(driver, "#loginButton")
    has_text(driver, "#pageContent h1", "Good day")


def test_04_add_retailer(driver):
    open_page(driver, "retailers", "Retailers")
    click(driver, '.page-heading [data-add="retailers"]')
    fill(driver, "#f-name", "Selenium Traders")
    fill(driver, "#f-contact", "9000000001")
    fill(driver, "#f-address", "Hubballi")
    save(driver)
    assert "9000000001" in row(driver, "Selenium Traders")


def test_05_duplicate_product_code_rejected(driver):
    open_page(driver, "fertilizers", "Fertilizer Master")
    click(driver, '.page-heading [data-add="fertilizers"]')
    for field, value in [("name", "Copy"), ("code", "MDH-DAP"), ("weight", "50 kg"), ("combination", "18:46:0")]:
        fill(driver, f"#f-{field}", value)
    click(driver, "#saveButton")
    has_text(driver, "#formError", "already exists")
    click(driver, "#cancelModal")


def test_06_inward_does_not_change_stock(driver):
    open_page(driver, "inward", "Stock Inward")
    click(driver, '.page-heading [data-add="inward"]')
    fill(driver, "#f-invoice", "SEL-INV-1")
    fill(driver, "#f-vehicle", "KA25AB1234")
    choose(driver, '#lines [data-field="fertilizerId"]', DAP)
    fill(driver, '#lines [data-field="qty"]', 50)
    save(driver)
    assert "pending" in row(driver, "SEL-INV-1").lower()
    assert "200 bags" in stock_row(driver, "Mahadhan DAP")


def test_07_confirm_unloading_adds_stock(driver):
    open_page(driver, "unloading", "Unloading")
    fill(driver, ".inline-input", 48)
    click(driver, "[data-confirm]")
    has_text(driver, "#toast", "Unloading confirmed")
    assert "248 bags" in stock_row(driver, "Mahadhan DAP")


def test_08_cannot_dispatch_more_than_stock(driver):
    record_outward(driver, "SEL-OUT-0", 9999)
    click(driver, "#saveButton")
    has_text(driver, "#formError", "Insufficient stock")
    click(driver, "#cancelModal")


def test_09_dispatch_reduces_stock(driver):
    record_outward(driver, "SEL-OUT-1", 30)
    save(driver)
    assert "not billed" in row(driver, "SEL-OUT-1").lower()
    assert "218 bags" in stock_row(driver, "Mahadhan DAP")


def test_10_create_bill(driver):
    open_page(driver, "billing", "Billing")
    click(driver, '.page-heading [data-add="billing"]')
    Select(find(driver, "#f-outwardId")).select_by_index(1)
    fill(driver, '#formLines [data-field="rate"]', 1350)
    has_text(driver, "#billTotal", "40,500.00")
    save(driver)
    assert "40,500.00" in row(driver, "SEL-OUT-1")


def test_11_search_history(driver):
    open_page(driver, "history", "Transaction History")
    fill(driver, "#tableSearch", "SEL-INV-1")
    rows = "#tableArea tbody tr"
    wait(driver).until(lambda d: len(d.find_elements(By.CSS_SELECTOR, rows)) == 1)
    assert "SEL-INV-1" in find(driver, rows).text
