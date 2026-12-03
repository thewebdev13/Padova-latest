import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { currentActor, validateOrigin } from '@/lib/auth';
import {
  bookingFileMime,
  sanitizeBookingFilename,
  writeBookingFileBytes,
} from '@/lib/booking-file-store';
import { database } from '@/lib/db';
import { execute } from '@/lib/finance';
import { AccessError } from '@/lib/users';
import { redactOperationalText } from '@/lib/operational-redaction';
import { databaseUnavailable, temporarilyUnavailable } from '@/lib/service-errors';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Store one file on a booking. Does not post a payment, cost, or refund, and does not send it. */
export async function POST(request: Request) {
  try {
    const actor = await currentActor();
    if (!actor) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    validateOrigin(request);
    const data = await request.formData();
    const file = data.get('file');
    if (!(file instanceof File)) throw new Error('File required');
    const bookingId = String(data.get('booking_id') || '').trim();
    if (!UUID.test(bookingId)) throw new Error('Open a booking before attaching a file');
    const commandId = String(data.get('command_id') || randomUUID());
    if (!UUID.test(commandId)) throw new Error('Attachment id is invalid');
    const filename = sanitizeBookingFilename(file.name);
    const mime = bookingFileMime(filename, file.type || '');
    const bytes = Buffer.from(await file.arrayBuffer());
    const stored = await writeBookingFileBytes(bookingId, commandId, bytes);
    const result = await execute(await database(), actor, {
      id: commandId,
      kind: 'booking_attach_file',
      data: {
        booking_id: bookingId,
        file_id: commandId,
        filename,
        mime_type: mime,
        byte_length: stored.byte_length,
        sha256: stored.sha256,
      },
    });
    return NextResponse.json(
      { result: { id: result.id, filename: result.filename, booking_id: bookingId } },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (e) {
    const message = redactOperationalText(e instanceof Error ? e.message : 'Attach failed');
    return NextResponse.json(
      {
        error: databaseUnavailable(e) ? temporarilyUnavailable : message,
      },
      {
        status:
          e instanceof AccessError
            ? e.status
            : message.startsWith('Permission required:')
              ? 403
              : databaseUnavailable(e)
                ? 503
                : 400,
      },
    );
  }
}
