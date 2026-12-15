/** Shared canonical validation — validate-code-format. */
import { tenruslParseArgs, tenruslValidateNormalizedInput } from './normalize-ids.mjs';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';
if (tenruslIsMain(import.meta.url)) tenruslRunCli(() => console.log('TenRusl PASS: validate-code-format', tenruslValidateNormalizedInput(tenruslParseArgs(['stage']))));
