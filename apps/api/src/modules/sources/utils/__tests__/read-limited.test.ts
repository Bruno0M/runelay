import { expect, test } from "bun:test";
import { readTextLimited } from "../read-limited";

test("reads a body under the limit", async () => {
  expect(await readTextLimited(new Response("hello"), 10)).toBe("hello");
  expect(await readTextLimited(new Response(null), 10)).toBe("");
});

test("refuses a body over the limit, declared or streamed", async () => {
  const declared = new Response("x", { headers: { "content-length": "100" } });
  await expect(readTextLimited(declared, 10)).rejects.toThrow("limite");
  const stream = new ReadableStream({
    start(controller) {
      for (let index = 0; index < 5; index += 1) controller.enqueue(new Uint8Array(4));
      controller.close();
    },
  });
  await expect(readTextLimited(new Response(stream), 10)).rejects.toThrow("limite");
});
