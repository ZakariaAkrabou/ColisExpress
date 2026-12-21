import assert from 'node:assert/strict';
import { WhatsappService } from '../src/services/whatsapp.service';
import { ColisService } from '../src/services/colis.service';

// 1. Moroccan & French local numbers with direction
assert.equal(WhatsappService.normalizePhone('06 55 44 88 77', 'FR_TO_MA'), '212655448877');
assert.equal(WhatsappService.normalizePhone('06.12.34.56.78', 'MA_TO_FR'), '33612345678');
assert.equal(WhatsappService.normalizePhone('05-22-48-90-10', 'FR_TO_MA'), '212522489010');
assert.equal(WhatsappService.normalizePhone('(01) 86 95 40 12', 'MA_TO_FR'), '33186954012');

// 2. International numbers with '+' or '00' or without '+'
assert.equal(WhatsappService.normalizePhone('+212 6 55 44 88 77', 'MA_TO_FR'), '212655448877');
assert.equal(WhatsappService.normalizePhone('+33 6 12 34 56 78', 'FR_TO_MA'), '33612345678');
assert.equal(WhatsappService.normalizePhone('00212 6 55 44 88 77'), '212655448877');
assert.equal(WhatsappService.normalizePhone('0033 6 12 34 56 78'), '33612345678');
assert.equal(WhatsappService.normalizePhone('212655448877'), '212655448877');
assert.equal(WhatsappService.normalizePhone('33612345678'), '33612345678');

// 3. Non-10-15 digit numbers are no longer rejected by strict regex
assert.equal(WhatsappService.normalizePhone('12345678'), '12345678');
assert.equal(WhatsappService.normalizePhone('+12345'), '12345');

// 4. Empty or non-digit strings
assert.deepEqual(WhatsappService.normalizePhoneWithReason(''), {
  normalizedPhone: null,
  reason: 'Missing receiver phone.',
});
assert.deepEqual(WhatsappService.normalizePhoneWithReason('   '), {
  normalizedPhone: null,
  reason: 'Missing receiver phone.',
});
assert.deepEqual(WhatsappService.normalizePhoneWithReason('abc'), {
  normalizedPhone: null,
  reason: 'Invalid phone format.',
});

async function runPreviewAndSendTests() {
  const originalGetAll = ColisService.getAllColis;
  ColisService.getAllColis = async () =>
    [
      {
        _id: 'c1',
        receiverName: 'Ali',
        receiverPhone: '06 55 44 88 77',
        fromCity: 'Paris',
        toCity: 'Casa',
        ncommand: '1/2',
        status: 'En transit',
        direction: 'FR_TO_MA',
      },
      {
        _id: 'c2',
        receiverName: 'Ali',
        receiverPhone: '+212655448877',
        fromCity: 'Paris',
        toCity: 'Casa',
        ncommand: '2/2',
        status: 'En transit',
        direction: 'FR_TO_MA',
      },
      {
        _id: 'c3',
        receiverName: 'Empty Phone',
        receiverPhone: '',
        fromCity: 'Lyon',
        toCity: 'Rabat',
        ncommand: '3/3',
        status: 'Ramassé',
        direction: 'FR_TO_MA',
      },
    ] as any;

  try {
    const preview = await WhatsappService.buildBulkPreview();
    assert.equal(preview.totalColis, 3);
    assert.equal(preview.uniqueRecipientsCount, 2);
    assert.equal(preview.invalidPhonesCount, 0);
    assert.equal(preview.recipients[0].ncommands.length, 2);
    assert.equal(preview.recipients[1].receiverName, 'Empty Phone');
    assert.equal(preview.recipients[1].normalizedPhone, '');
  } finally {
    ColisService.getAllColis = originalGetAll;
  }

  console.log('All relaxed WhatsApp phone & preview tests passed.');
}

runPreviewAndSendTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
