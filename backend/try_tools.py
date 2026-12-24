import json
from app.database import sessionLocal
from app.models.user import User
from app.ai.tools import ToolContext, run_tool, tool_definitions_for

EMAIL = "corazon23@gmail.com"   # change to a real customer account that has reservations

db = sessionLocal()
user = db.query(User).filter(User.email == EMAIL).first()
ctx = ToolContext(db=db, user=user)

def show(name, args):
    print(f"\n{name} {args}")
    print(json.dumps(run_tool(name, args, ctx), indent=2, default=str))

show("search_restaurants", {"query": "vino"})
show("search_restaurants", {"cuisine": "italian", "limit": 3})
show("get_my_reservations", {})
show("get_my_reservations", {"user_id": 5})     # must be refused
show("get_my_reservations", {"limit": 500})     # must be refused
show("delete_everything", {})                   # must be refused
print(json.dumps([t["name"] for t in tool_definitions_for(user)]))
db.close()

show("get_my_reservations", {})                                  # cancelled ones are gone
show("get_my_reservations", {"include_cancelled": True})        # all of them again
show("get_restaurant_menu", {"restaurant_id": 2})
show("get_restaurant_menu", {"restaurant_id": 9999})            # not found
show("check_availability", {"restaurant_id": 2, "reservation_date": "2027-01-10",
                            "reservation_time": "19:00", "party_size": 2})
show("check_availability", {"restaurant_id": 2, "reservation_date": "2020-01-10",
                            "reservation_time": "19:00", "party_size": 2})   # already passed
show("check_availability", {"restaurant_id": 2, "reservation_date": "2030-01-10",
                            "reservation_time": "19:00", "party_size": 2})   # too far ahead
show("check_availability", {"restaurant_id": 2, "reservation_date": "not a date",
                            "reservation_time": "19:00", "party_size": 2})   # invalid arguments
show("navigate", {"target": "my_reservations"})
show("navigate", {"target": "restaurant_detail", "restaurant_id": 2})
show("navigate", {"target": "restaurant_detail"})                          # needs an id
show("navigate", {"target": "restaurant_detail", "restaurant_id": 9999})   # no such restaurant
show("navigate", {"target": "admin_dashboard"})                            # customer: refused, admin: ok
show("navigate", {"target": "https://evil.example"})                       # invalid argument
print([a.model_dump() for a in ctx.actions])                               # the one recorded action