import assert from "node:assert/strict";
import test from "node:test";
import { extractOrderDetails } from "../src/parse.ts";

test("extractOrderDetails parses live z_v3 line widgets + cart_bill_item", () => {
  const sdui = {
    response: {
      snippets: [
        {
          widget_type: "z_v3_image_text_snippet_type_30",
          data: {
            title: { text: "Whole Farm Premium Clove Whole" },
            subtitle1: { text: "50 g x 1" },
            subtitle3: { text: "~~<regular-200|{grey-600|₹140}>~~ ₹76" },
          },
          tracking: { common_attributes: { order_id: "2512810954", product_id: "525541" } },
        },
        {
          widget_type: "z_v3_image_text_snippet_type_30",
          data: {
            title: { text: "Yolkers Classic White Eggs" },
            subtitle1: { text: "6 pieces x 2" },
            subtitle3: { text: "₹120" },
          },
          tracking: { common_attributes: { order_id: "2512810954", product_id: "541732" } },
        },
        {
          widget_type: "cart_bill_item",
          data: {
            left_header: { text: "MRP" },
            right_header: { text: "₹1,775" },
          },
        },
        {
          widget_type: "cart_bill_item",
          data: {
            left_header: { text: "Product discount" },
            right_header: { text: "-₹619" },
          },
        },
        {
          widget_type: "cart_bill_item",
          data: {
            left_header: { text: "Item total" },
            right_header: { text: "₹1,156" },
          },
        },
        {
          widget_type: "cart_bill_item",
          data: {
            left_header: { text: "Handling charge" },
            right_header: { text: "+₹9" },
          },
        },
        {
          widget_type: "cart_bill_item",
          data: {
            left_header: { text: "Delivery charges" },
            right_header: { text: "FREE" },
          },
        },
        {
          widget_type: "cart_bill_item",
          data: {
            left_header: { text: "Bill total" },
            right_header: { text: "₹1,165" },
          },
        },
      ],
    },
  };

  const details = extractOrderDetails(sdui, { cart_id: "3728128762" });
  assert.equal(details.order_id, "2512810954");
  assert.equal(details.cart_id, "3728128762");
  assert.equal(details.items.length, 2);
  const clove = details.items.find((i) => i.product_id === 525541);
  assert.ok(clove);
  assert.equal(clove.quantity, 1);
  assert.equal(clove.unit, "50 g");
  assert.equal(clove.mrp, 140);
  assert.equal(clove.line_total, 76);
  const eggs = details.items.find((i) => i.product_id === 541732);
  assert.ok(eggs);
  assert.equal(eggs.quantity, 2);
  assert.equal(eggs.line_total, 120);
  assert.equal(eggs.unit_price, 60);
  assert.equal(details.bill.total_mrp, 1775);
  assert.equal(details.bill.discount, 619);
  assert.equal(details.bill.item_total, 1156);
  assert.equal(details.bill.handling_charge, 9);
  assert.equal(details.bill.delivery_charge, 0);
  assert.equal(details.bill.payable, 1165);
});

test("extractOrderDetails still reads cart_item nodes", () => {
  const details = extractOrderDetails({
    cart_item: { product_id: 101, product_name: "Amul Gold Milk", quantity: 2, price: 34, mrp: 36, unit: "500 ml" },
  });
  assert.equal(details.items.length, 1);
  assert.equal(details.items[0].line_total, 68);
});
