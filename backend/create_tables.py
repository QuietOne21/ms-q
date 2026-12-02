import os
from dotenv import load_dotenv
from sqlalchemy import create_engine
from app.database import Base
from app.models import (user, restaurant, restaurant_table, menu_category, menu_item, reservation, order, payment, review)

load_dotenv()

admin_engine = create_engine(os.getenv("ADMIN_DATABASE_URL"))
Base.metadata.create_all(bind=admin_engine)
print("Tables are up to date.")



