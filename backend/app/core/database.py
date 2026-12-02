
import sqlite3
from pathlib import Path

# Store the database inside the backend folder
BASE_DIR = Path(__file__).resolve().parents[2]
DATABASE_PATH = BASE_DIR / "fault_history.db"


def get_connection():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    connection = get_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS fault_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            fault_type TEXT NOT NULL,
            fault_current REAL NOT NULL,
            timestamp TEXT NOT NULL
        )
    """)

    connection.commit()
    connection.close()


def save_fault(fault_type, fault_current, timestamp):
    connection = get_connection()

    connection.execute(
        """
        INSERT INTO fault_history
        (fault_type, fault_current, timestamp)
        VALUES (?, ?, ?)
        """,
        (fault_type, fault_current, timestamp)
    )

    connection.commit()
    connection.close()


def get_fault_history():
    connection = get_connection()

    records = connection.execute(
        """
        SELECT id, fault_type, fault_current, timestamp
        FROM fault_history
        ORDER BY id DESC
        """
    ).fetchall()

    connection.close()

    return [dict(record) for record in records]


def clear_fault_history():
    connection = get_connection()

    connection.execute("DELETE FROM fault_history")

    connection.commit()
    connection.close()
