from fastapi import Query

class PageParams:
    def __init__(
        self, 
        limit: int = Query(20, ge=1, le=100),
        offset: int = Query(0, ge=0),
    ):
        self.limit =limit
        self.offset = offset

def paginate(query, params: PageParams) -> dict:
    total = query.count()
    items = query.offset(params.offset).limit(params.limit).all()
    return {"items": items, "total": total, "limit": params.limit, "offset": params.offset}