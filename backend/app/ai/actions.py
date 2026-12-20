from app.models.user import User, UserRole
from app.schemas.assistant import NavigateAction

ADMIN_ONLY_TARGETS = {"admin_dashboard"}


def is_action_allowed(action: NavigateAction, user: User) -> bool:
    if action.target in ADMIN_ONLY_TARGETS and user.role != UserRole.res_admin:
        return False
    if action.target == "restaurant_detail" and action.restaurant_id is None:
        return False
    return True


def sanitize_actions(actions: list[NavigateAction], user: User) -> list[NavigateAction]:
    return [action for action in actions if is_action_allowed(action, user)]