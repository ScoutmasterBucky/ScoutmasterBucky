# Payments, payment logs and purchase orders

Scoutbook Plus keeps a ledger per youth and adult ("payment logs"), builds purchase orders for badges to buy at the Scout Shop, and takes online payments through Stripe. Everything here needs a token 🔒. Bodies come from the official web app 📦.

None of this is needed for bulk sign-off. It is documented because a merit badge class tool might want to record a class fee for each youth, and because leader approval can create a purchase order (see [youth-advancement.md](youth-advancement.md)).

## Endpoint summary

| Method | Path | Purpose |
|---|---|---|
| GET | `/advancements/{userId}/paymentLogs?unitId=` | One person's ledger and balance |
| POST | `/advancements/v2/users/paymentLogs` | **Add ledger entries** for one or many people |
| PUT | `/advancements/v2/organization/{organizationGuid}/paymentLogs/{paymentLogId}` | Edit an entry |
| DELETE | `/advancements/v2/organization/{organizationGuid}/paymentLogs/{paymentLogId}` | Delete an entry |
| POST | `/advancements/v2/organization/{organizationGuid}/paymentLogs/{paymentLogId}/processPayment` | Pay an entry online |
| GET | `/advancements/v2/organization/{organizationGuid}/paymentLogs` | The unit's own ledger |
| GET | `/advancements/v2/organization/{organizationGuid}/paymentLogSummary` | Unit totals |
| GET | `/advancements/v2/organization/{organizationGuid}/balanceDetails` | Balance per member |
| POST | `/advancements/v2/users/paymentLogs/comments` | Comments on entries (a read sent as POST) |
| POST | `/advancements/v2/users/paymentLogs/comments/add` | Add a comment |
| GET | `/organizations/v2/units/{organizationGuid}/paymentLogCategories` | The unit's categories |
| GET, POST | `/advancements/v2/{organizationGuid}/purchaseOrders` | List or create purchase orders |
| GET, PUT | `/advancements/v2/{organizationGuid}/purchaseOrders/{purchaseOrderId}` | One purchase order |
| POST | `/advancements/v2/{organizationGuid}/purchaseOrders/{purchaseOrderId}/items` | Add items |
| POST | `/advancements/v2/{organizationGuid}/purchaseOrders/{purchaseOrderId}/items/delete` | Remove items |
| GET | `/organizations/v2/{organizationGuid}/orders` | Unit orders 📚 |
| GET, POST, PUT | `/organizations/v2/payment/{organizationGuid}/stripe/profile` | The unit's Stripe account profile |
| GET | `/organizations/v2/payment/{organizationGuid}/stripe/onboardURL` | Link to set up Stripe for the unit |
| GET | `payments.scouting.org/api/stripe/merchantStatus?merchant_num=` | Whether the unit can take card payments |
| POST | `payments.scouting.org/api/stripe/createCheckoutIntent` | Start a card payment |
| POST | `payments.scouting.org/api/stripe/checkoutCreate` | Finish creating the checkout |
| POST | `scoutbook.scoutshop.org/rest/V1/guest-carts` | Create a Scout Shop cart |
| POST | `scoutbook.scoutshop.org/rest/V1/guest-carts/{cartToken}/multiItems` | Fill the cart |

## Payment logs

### Adding entries: `POST /advancements/v2/users/paymentLogs` 📦

One call can add entries for several people:

```json
{
  "organizationGuid": "…",
  "paymentLogs": [
    {
      "source": "User",
      "userId": 12345678,
      "unitId": 123456,
      "paymentType": "Charge",
      "amount": -15.00,
      "logDate": "2026-12-08",
      "description": "Merit badge class fee",
      "category": "…",
      "notes": "",
      "paymentDueDate": "2026-12-31",
      "transactionId": null,
      "applyPaymentLogId": null,
      "calendarEventId": 98765
    }
  ]
}
```

- **Response:** `{ids: [...]}`, the new `paymentLogId`s in order.
- **`source`:** `"User"` for a person's ledger, `"Unit"` for the unit's own ledger (no `userId`).
- **`paymentType`:** `Online`, `Credit`, `Payment`, `Charge` or `Debit`. A deposit into a Scout account uses `ScoutAccountDeposit` in the form and is sent as a `Payment`.
- **Sign of `amount`:** the app makes charges and debits negative and everything else positive. It accepts a comma as the decimal point in the form and rounds to cents.
- **Optional fields:** `category`, `calendarEventId` and `paymentDueDate` are left out when empty. `applyPaymentLogId` links a payment to the charge it pays.
- **Categories:** from `GET /organizations/v2/units/{organizationGuid}/paymentLogCategories`.

### Editing and deleting

`PUT …/organization/{organizationGuid}/paymentLogs/{paymentLogId}` takes the same entry without `source` and `paymentType` (the app passes the type separately). `DELETE` on the same path removes the entry.

### Reading

- **One person:** `GET /advancements/{userId}/paymentLogs?unitId={unitId}` returns `{balanceDetails, paymentLogs}`. `unitId` is the numeric unit ID.
- **Unit:** the unit ledger, the summary and per-member balances are the three `GET …/organization/{organizationGuid}/…` calls in the table.

### Paying online

A family pays an entry by card through Stripe:

1. The app adds a `Payment` entry with `paymentType: "Online"` and gets its ID back.
2. It creates a Stripe checkout on `payments.scouting.org` (`createCheckoutIntent`, then `checkoutCreate`).
3. `processPayment` on the entry records the result.

Units set up Stripe through the `stripe/profile` and `stripe/onboardURL` calls. `GET …/stripe/profile` without a token returns `C401` from the backend rather than the gateway's `M401`, which shows the gateway lets that route through without a token check.

A Scoutmaster Bucky tool should not take or move money. Recording a charge in the ledger is the most it should do.

## Purchase orders and the Scout Shop

Purchase orders list badges a unit needs to buy.

- **Create:** `POST /advancements/v2/{organizationGuid}/purchaseOrders` with `{dateCreated: "YYYY-MM-DD", userId}` (the leader), then items.
- **Items:** `POST …/purchaseOrders/{purchaseOrderId}/items` takes `[{userId, advancementType, advancementId}]`. Awards also carry `userAdvancementId` (the `userAwardId`).
- **Remove items:** `POST …/items/delete`.
- **From leader approval:** `POST /advancements/setToLeaderApproved` returns a `poid` when approving advancements adds them to a purchase order. See [youth-advancement.md](youth-advancement.md).

### Sending a purchase order to the Scout Shop

The web app can turn a purchase order into a Scout Shop cart:

1. `POST {scoutshop}/rest/V1/guest-carts` creates a cart. **The app sends the user's Scouting America token to the Scout Shop host** in the `Authorization` header.
2. `POST {scoutshop}/rest/V1/guest-carts/{cartToken}/multiItems` with `{items}` fills it.
3. `PUT /advancements/v2/{organizationGuid}/purchaseOrders/{purchaseOrderId}` with `{cartToken}` links the cart to the purchase order.

`{scoutshop}` is `https://scoutbook.scoutshop.org` in production. The `/rest/V1/guest-carts` path is the standard Magento REST API.
