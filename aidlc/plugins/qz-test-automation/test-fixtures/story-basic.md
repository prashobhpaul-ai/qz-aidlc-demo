# DEMO-100 Quote a shipment

As an agent, I want to price a shipment, so that I can tell the customer the price.

## Acceptance Criteria

AC1: Given the agent is on the Rate Quote screen
When they enter origin, destination and weight and select Get Price
Then the total price is shown

AC2: The weight must be between 1 and 500 lb.

- AC3: Given origin equals destination, When the quote is requested through the API, Then the API returns 400 with an error code and no quote is created.

- AC4: Given a quote is shown, When the agent selects Book, Then the booking screen opens with the quote's values filled in.

## Parameters

| Name | Type | Required | Values |
|---|---|---|---|
| origin | code | yes | |
| destination | code | yes | |
| serviceLevel | enum | yes | N, R, S |
| uom | enum | yes | LB, KG |
| commodity | enum | yes | GEN, PER |

## Decision table

| id | hazmat | international | outcome |
|---|---|---|---|
| DR-1 | yes | no | Screening fee added |
| DR-2 | no | no | No screening fee |

## States

- Draft -> [submit] -> Quoted
- Quoted -> [book] -> Booked

## Interfaces

- POST /v1/pricing/rate-quotes
