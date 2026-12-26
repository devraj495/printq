# PrintQ

PrintQ lets students send a PDF to a campus print shop, get a token, and go only when the print is ready.

## The problem

Before exams, students wait in long lines at print shops. They cannot see which shop is busy, and shopkeepers get too much work at once.

Each shop in PrintQ has an order limit. When the shop is full, it stops taking orders, and students can choose another shop.

## Features

| Student | Shopkeeper | Admin |
|---|---|---|
| Sign up and log in | See new orders live | Add and delete shops |
| See how busy each shop is, before logging in | Open the PDF and print | Create shopkeeper logins |
| Choose A4 or A3, colour, binding or lamination | See sales by day or month, and what sold | |
| Send a message with an order | Read the message before printing | |
| Upload a PDF and get a price and token | Mark orders ready, collected or rejected | |
| Follow each step of an order, live | Open or close the shop | |
| See past orders and spending | Search all orders and download sales for Excel | |
| Cancel a waiting order, or order again | Change prices and the order limit | |

Online payment with Razorpay test mode is optional. Without Razorpay keys, students pay at the counter. Payment and refund were both tried with real test keys: choose Netbanking, any bank, then Success.

## Tools

React (with React Router), Node.js, Express, MongoDB (Mongoose), Socket.io, Cloudinary and Razorpay.

## Run it on your computer

You need Node.js 22.12 or newer, a MongoDB database and a free Cloudinary account.

1. Install the packages: `npm run setup`
2. Copy `server/.env.example` to `server/.env` and fill in your values.
3. In Cloudinary, open **Settings > Security** and allow delivery of PDF and ZIP files.
4. Add test data: `npm run seed --prefix server`
5. Start the backend: `npm run dev --prefix server`
6. In a second terminal, start React: `npm run dev --prefix client`
7. Open http://localhost:5173

### Test accounts

These come from the seed script. Change them before any real use.

| Role | Email | Password |
|---|---|---|
| Shopkeeper (34A) | shop34a@example.com | shop12345 |
| Admin | admin@example.com | admin12345 |
| Student | Create one on the login page | |

## Tests

Run `npm test`. The first run downloads a small test database. The tests never use your real database, Cloudinary or Razorpay.

There are 23 tests. They cover common attacks, failed refunds, the shop's order list, prices, sales reports, opening PDFs, bad files, roles, status order, full shops, failed uploads and payment checks. There are no automated frontend tests yet.

To check the code for mistakes such as unused variables, run `npm install` once in the main folder, then `npm run lint`.

## How it works

```
React  --- API requests --->  Express  --->  MongoDB (users, shops, orders)
React  <-- live updates --->  Socket.io      Cloudinary (private PDFs)
```

A request goes through: route > middleware (checks) > controller > model > reply.

**Order status:** Awaiting payment (online only) > Pending > Printing > Ready > Collected. An order can also be Cancelled, Rejected or Not collected.

### Main decisions

- **The server decides the price.** It counts the pages itself, because a browser can send a false number.
- **One database update takes a queue place.** It checks the limit and adds 1 together, so two students cannot take the last place.
- **Sales come from paid orders only.** MongoDB adds them up by day in Indian time. Refunded orders are left out.
- **Only shopkeepers set prices.** An admin adds a shop, but it stays closed until its shopkeeper sets the prices.
- **A deleted shop is hidden, not erased.** Students keep their order history. A shop with unfinished orders cannot be deleted.
- **PDFs are private.** The backend checks the login and the shop, then sends the file itself. The storage link never reaches a browser.
- **"Ready" is a manual click.** A website cannot know if the paper jammed.
- **"Ready" frees the queue place.** Prints that nobody collects do not block the shop.
- **Shops have codes such as 34A.** One block can have many shops, and the token shows the right one.

## API

All addresses start with `/api`.

| Method and address | Who | Use |
|---|---|---|
| POST /auth/register, /auth/login | Anyone | Sign up, log in |
| POST /auth/logout | Anyone | Log out |
| GET, PATCH /auth/me | Logged in | See or change own details |
| POST /auth/password | Logged in | Change password |
| GET /shops | Anyone | List shops |
| GET, PATCH /shops/mine | Shopkeeper | See or change own shop |
| GET /shops/mine/sales | Shopkeeper | Sales for 7 days, 30 days or 12 months |
| GET /shops/mine/sales.csv | Shopkeeper | The same sales as a file for Excel |
| POST /orders | Student | Upload a PDF and order |
| GET /orders/my, /orders/my/summary | Student | Own orders and totals |
| PATCH /orders/:id/cancel | Student | Cancel an order |
| GET, POST /orders/:id/payment | Student | Start or confirm online payment |
| GET /orders/queue | Shopkeeper | Orders waiting now |
| GET /orders/shop | Shopkeeper | All orders, with filter, search and pages |
| GET /orders/:id/file | Shopkeeper | Open the PDF |
| PATCH /orders/:id/status | Shopkeeper | Change the status |
| POST /admin/shops | Admin | Add a shop and its login |
| DELETE /admin/shops/:id | Admin | Delete a shop that has no unfinished orders |

## Branches

| Branch | Work that belongs there | Main folders |
|---|---|---|
| `main` | The complete, working app | Everything |
| `frontend` | React screens and styles | `client/` |
| `backend` | API, database, live updates and payment | `server/`, except `server/test/` |
| `testing` | Automated tests | `server/test/` |
| `docs` | README and notes | `README.md`, `NOTES.md` |

Every branch starts from `main` and holds the full project, so the app runs on any of them. Each change is made on its own branch, tested, and then merged into `main`. The branches were added after the first version was built on `main`.

## Problems found and fixed

1. **Git showed 578 files.** `.gitignore` was empty, so `node_modules` was included. Adding it fixed this.
2. **The server said "running" when it had failed.** Port 4000 was busy and the error was ignored. The server now shows the error and stops.
3. **An order accepted 1.5 copies.** The model did not check for whole numbers. It does now.
4. **The PDF tab stayed empty after clicking Print.** Testing each link showed that Cloudinary's download link took over 12 seconds, while its signed delivery link took 1 to 2. The backend now uses the signed link and sends the PDF itself.
5. **A student could get a print and a refund.** If the same payment confirmation arrived twice at once, the second one refunded a good order. The server now looks at the order again before refunding.
6. **8 orders sent at once passed the limit of 3.** All of them were counted before any was saved. A student can now send only one order at a time.
7. **Only one shop was possible in each block.** The unique rule moved from the block to a shop code.

## Use of AI tools

**CodeZero** reviewed the code at different stages:

| What it said | How it was checked | Result |
|---|---|---|
| The server could say "running" after a failed start | Started it in two terminals | Correct, and fixed |
| Copies could be decimals | Tested an order with 1.5 copies | Correct, and fixed |
| A repeated payment confirmation refunds a good order | Wrote a test that sends it 3 times at once. It failed, then passed after the fix. | Correct, and fixed |
| The project had no commits | Ran `git log` | Wrong, a commit existed |

**Claude** guided the first steps (server, database, login and shops). It then wrote most of the code for orders, live updates, payment, tests, the React screens and this README.

The photos in `client/public/images/` were made with Google Gemini, from prompts written with Claude.

## Limitations

- A stolen login works for up to 2 hours, even after logout or a password change.
- Checking that a file is a PDF does not prove that it is safe.
- If a student pays but closes the browser before it reports back, the order is not confirmed. A Razorpay webhook would fix this.
- A failed refund is saved as "refund pending" and must be completed in Razorpay. This happened once in testing: a new test account refused a refund with only "invalid request sent". After a larger test payment, the next refund worked, so a low account balance was the likely cause.
- The limit of one order at a time is kept in memory, so it works with one server.
- Live updates work with one server. More servers would need a shared Socket.io adapter.

## Future scope

Shop owner signup with admin approval, reviews, complaints, QR pickup, coupons, OTP login for shopkeepers, Word and photo files, estimated waiting time, limits for students who do not collect prints, and support for more campuses.
