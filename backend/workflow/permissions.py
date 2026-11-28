#checking whether a user is allowed to view a Case
from django.db.models import Q

from accounts.permissions import is_active_approved_user


def can_access_case(user, case):
    """Restrict case visibility to its creator and authorized members."""
    if case is None or not is_active_approved_user(user):
        return False
    if case.created_by_id == user.id:
        return True
    return case.members.filter(pk=user.pk).exists()


def filter_accessible_cases(queryset, user):
    """Return only cases the user created or belongs to as a member."""
    if not is_active_approved_user(user):
        return queryset.none()
    return queryset.filter(
        Q(created_by=user) | Q(members=user)
    ).distinct()