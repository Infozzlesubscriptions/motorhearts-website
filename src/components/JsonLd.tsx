import "server-only";

import type { Graph } from "schema-dts";
import { serializeJsonLd } from "@/lib/schema";

export default function JsonLd({ data, id = "motorhearts-page-schema" }: { data: Graph; id?: string }) {
  return <script id={id} type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
