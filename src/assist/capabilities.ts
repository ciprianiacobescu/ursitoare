// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { CapabilitySite, Catalogue, Flow } from "../authoring/index.ts";

export interface AuthorCapabilities {
  reads_untrusted: boolean;
  reads_private: boolean;
  has_send_or_pay: boolean;
  evidence: {
    reads_untrusted: CapabilitySite[];
    reads_private: CapabilitySite[];
    has_send_or_pay: CapabilitySite[];
  };
}

export function capabilitiesOf(_flow: Flow, _catalogue: Catalogue): AuthorCapabilities {
  throw new Error("not implemented");
}
