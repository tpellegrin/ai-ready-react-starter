# Find invoices, and send somebody what you found

People look for invoices all day: "the overdue ones of Nordlys, the largest
first". When they have found them, they send a colleague the address of the
page, and the colleague should see the same invoices.

- The page is called "Invoices", its address is `/invoices`, and it is in the
  navigation.
- It shows ten invoices at a time, the highest number first, and says how many
  there are: "23 in total". For each: the number, the customer, what it is for,
  when it is due, its status and the amount in euros.
- There is one field to search in ("Search invoices"), a choice "Status" (All,
  Draft, Sent, Overdue, Paid), and people can sort by number, due date and
  amount, both ways. "Next" and "Previous" lead through the pages.
- People come back to what they had found: after a reload, with the browser's
  Back button, and when they had to sign in first.
- "No invoices yet" is for somebody who has none. When a search finds nothing,
  say so and offer a way back to all of them.
- They do this at their desk and on a phone.

## The API

`GET /invoices?q=&status=&sort=&page=&pageSize=` where `sort` is `number`,
`dueOn` or `amountCents`, with a `-` before it for the other direction:

```json
{
  "items": [
    {
      "id": "inv-201",
      "number": "INV-2026-201",
      "customer": {
        "id": "cus-1",
        "name": "Nordlys Architects",
        "city": "Oslo"
      },
      "subject": "Survey",
      "status": "sent",
      "amountCents": 125050,
      "issuedOn": "2026-04-10",
      "dueOn": "2026-05-10",
      "updatedAt": "2026-04-10T09:30:00.000Z"
    }
  ],
  "total": 23,
  "totals": { "outstandingCents": 912000, "overdueCents": 80000, "drafts": 3 }
}
```

A `page` that does not exist answers with no `items` and the right `total`.
