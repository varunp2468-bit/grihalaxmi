"""Selenium tests for Grihalaxmi Agro Center.

Starts its own copy of the Node server on port 5099 with a temporary MySQL database
(grihalaxmi_test), so your real data is never touched. Tests run in order, like one working day.

Run from the project folder:  python -m pytest tests/test_selenium.py -v
(Build the frontend first: npm run build)
"""
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select, WebDriverWait

HERE = Path(__file__).resolve().parent
ROOT = HERE if (HERE / "backend").exists() else HERE.parent
URL = "http://127.0.0.1:5099"
USER, PASSWORD = "owner", "Test@12345"
DAP = "101"  # sample data: Mahadhan DAP, 200 bags


@pytest.fixture(scope="session")
def server():
    env = dict(os.environ, PORT="5099", DB_NAME="grihalaxmi_test")
    backend = ROOT / "backend"
    npm = "npm.cmd" if os.name == "nt" else "npm"
    # Start from an empty test database every run.
    drop = (
        "import mysql from 'mysql2/promise';import {config} from './src/config.js';"
        "const c=await mysql.createConnection({host:config.db.host,port:config.db.port,user:config.db.user,password:config.db.password});"
        "await c.query('DROP DATABASE IF EXISTS grihalaxmi_test');await c.end();"
    )
    subprocess.run(["node", "--input-type=module", "-e", drop], cwd=backend, env=env, check=True)
    subprocess.run([npm, "run", "db:init"], cwd=backend, env=env, check=True, stdout=subprocess.DEVNULL)
    process = subprocess.Popen(["node", "src/server.js"], cwd=backend, env=env,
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
    # The page redraws itself after each action, so ignore elements that get replaced.
    from selenium.common.exceptions import StaleElementReferenceException
    return WebDriverWait(driver, 10, ignored_exceptions=[StaleElementReferenceException])


def find(driver, css):
    return wait(driver).until(EC.visibility_of_element_located((By.CSS_SELECTOR, css)))


def click(driver, css):
    wait(driver).until(EC.element_to_be_clickable((By.CSS_SELECTOR, css))).click()


def fill(driver, css, value):
    element = find(driver, css)
    element.clear()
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
    click(driver, "#loginButton")
    has_text(driver, "#pageContent h1", "Good day, Test Owner")


def test_02_logout_and_wrong_password(driver):
    click(driver, "#logout")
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
    assert "Pending" in row(driver, "SEL-INV-1")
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
    assert "Not billed" in row(driver, "SEL-OUT-1")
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
    visible = [r for r in driver.find_elements(By.CSS_SELECTOR, "#tableArea tbody tr") if r.is_displayed()]
    assert len(visible) == 1 and "SEL-INV-1" in visible[0].text
