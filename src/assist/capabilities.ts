import { capabilityEvidence } from "../authoring/index.ts";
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

export function capabilitiesOf(flow: Flow, catalogue: Catalogue): AuthorCapabilities {
  const e = capabilityEvidence(flow, catalogue);
  return {
    reads_untrusted: e.reads_untrusted.length > 0,
    reads_private: e.reads_private.length > 0,
    has_send_or_pay: e.has_send_or_pay.length > 0,
    evidence: {
      reads_untrusted: e.reads_untrusted,
      reads_private: e.reads_private,
      has_send_or_pay: e.has_send_or_pay,
    },
  };
}
