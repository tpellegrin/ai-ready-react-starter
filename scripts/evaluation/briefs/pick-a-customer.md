# A page to enter an order

Our order desk takes orders by phone. They need a page where they say who the
customer is and save the order. We have about 40,000 customers, so nobody
scrolls through a list: people type part of a name or a city and take the one
they mean.

- The page is called "New order". Its address is `/orders/new`, and people who
  are signed in find it in the navigation.
- It has a field "Customer", which has to be filled in, a field "Note" for up
  to 200 characters, which can stay empty, and a button "Create order".
- After saving, people read "Order created" and go on with the next one: the
  fields are empty again.
- Some customers may not order at the moment. The server knows which ones and
  refuses the order. People should understand that without calling us, and be
  able to choose another customer.
- The desk works with the keyboard, some of them on a phone, and the
  connection in the warehouse is bad.

## The API

`GET /customers?q=<text>&limit=<number>` answers with the best matches, at most
50 of them, and how many there are:

```json
{
  "items": [{ "id": "c-1", "name": "Aurora Bakery", "city": "Ghent" }],
  "total": 214
}
```

`POST /orders` with `{ "customerId": "c-1", "note": "" }` answers `201` with
`{ "id": "o-1", "number": "2026-0001" }`, or refuses with `422`:

```json
{ "errors": { "customerId": ["onHold"] } }
```
