/** Shared canonical validation — validate-id-consistency. */
import { tenruslParseArgs, tenruslValidateNormalizedInput } from './normalize-ids.mjs';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';
if (tenruslIsMain(import.meta.url)) tenruslRunCli(() => console.log('TenRusl PASS: validate-id-consistency', tenruslValidateNormalizedInput(tenruslParseArgs(['stage']))));
