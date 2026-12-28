# Who sits where

We plan weddings. The day before, somebody always cancels, and we move guests
from one table to another until it works. Today we do that with paper cards on
a floor plan, and that is how it should feel on the screen: take a guest and
put them at another table.

- The page is called "Seating", its address is `/seating`.
- Every table is there with its name, how many seats are left, and its guests.
- A table takes eight guests. Nobody can be put at a full one.
- A move is saved at once. When that fails, the guest is back where they were,
  and we know about it.
- One of us cannot use a mouse and does this job, too.
- We use it on a tablet in the hall.

## The API

`GET /seating`:

```json
{
  "tables": [{ "id": "t-1", "name": "Table 1", "seats": 8 }],
  "guests": [{ "id": "g-1", "name": "Ada Reis", "tableId": "t-1" }]
}
```

`PUT /guests/<id>` with `{ "tableId": "t-2" }` answers `200` with the guest, or
`409` when the table is full.
