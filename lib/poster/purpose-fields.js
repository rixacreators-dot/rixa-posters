/**
 * Enriches purpose fieldsConfig dynamically so event, seminar, competition, announcement,
 * group, and campus branding workflows consistently collect Date, Time, Venue,
 * Coordinator, and Convenor details before AI generation.
 */

const SCHEDULE_EVENT_PATTERN =
  /event|workshop|seminar|announcement|promotion|competition|hackathon|fest|meet|alumni|conclave|summit|conference|greeting|campaign|notice|project|other/i;

const ORGANIZER_EVENT_PATTERN =
  /event|workshop|seminar|announcement|promotion|competition|hackathon|fest|meet|alumni|conclave|summit|conference|project/i;

export function enrichPurposeFields(purpose, audienceSlug = '') {
  const baseFields = Array.isArray(purpose?.fieldsConfig)
    ? purpose.fieldsConfig.map((f) => ({ ...f }))
    : [];

  const slug = String(purpose?.slug || '');
  const name = String(purpose?.name || '');
  const aud = String(audienceSlug || purpose?.audienceCategory?.slug || '');
  const combined = `${slug} ${name}`;

  const hasKey = (k) => baseFields.some((f) => f.key === k);
  const addField = (field) => {
    if (!hasKey(field.key)) baseFields.push(field);
  };

  // Normalize old merged "Date & Time" label so Time gets its own crisp input
  for (const field of baseFields) {
    if (field.key === 'date' && /date\s*&\s*time/i.test(field.label || '')) {
      field.label = 'Date';
      field.placeholder = field.placeholder || 'e.g. 12th December, 2026';
    }
  }

  // Student achievement context: class / year / registration & motto where useful
  if (aud === 'student') {
    if (!hasKey('classOrYear') && !hasKey('registerNumber')) {
      addField({
        key: 'classOrYear',
        label: 'Class / Year (Optional)',
        type: 'text',
        required: false,
        placeholder: 'e.g. III Year – AIML / II B.Com. FS',
      });
    } else if (!hasKey('classOrYear')) {
      addField({
        key: 'classOrYear',
        label: 'Class / Year (Optional)',
        type: 'text',
        required: false,
        placeholder: 'e.g. III Year – AIML',
      });
    }
  }

  const needsSchedule =
    aud === 'college-branding' ||
    aud === 'group' ||
    SCHEDULE_EVENT_PATTERN.test(combined);

  if (needsSchedule) {
    addField({
      key: 'date',
      label: 'Event / Occasion Date',
      type: 'text',
      required: false,
      placeholder: 'e.g. 12th December, 2026',
    });
    addField({
      key: 'time',
      label: 'Time',
      type: 'text',
      required: false,
      placeholder: 'e.g. 10:00 AM Onwards',
    });
    addField({
      key: 'venue',
      label: 'Venue / Hall',
      type: 'text',
      required: false,
      placeholder: 'e.g. Sir C. V. Raman Block, Room No. 401 / Auditorium',
    });
  }

  const needsOrganizers =
    aud === 'college-branding' ||
    aud === 'group' ||
    ORGANIZER_EVENT_PATTERN.test(combined);

  if (needsOrganizers && !/official-notice/i.test(slug)) {
    addField({
      key: 'coordinator',
      label: 'Coordinator Name & Designation',
      type: 'text',
      required: false,
      placeholder: 'e.g. Mr. Rm. Chockalingam, Assistant Professor',
    });
    addField({
      key: 'convenor',
      label: 'Convenor Name & Designation',
      type: 'text',
      required: false,
      placeholder: 'e.g. Dr. S. Venkatachalam, Associate Dean',
    });
    addField({
      key: 'presidedBy',
      label: 'Presided By / Patron (Optional)',
      type: 'text',
      required: false,
      placeholder: 'e.g. Dr. J. P. Ananth, Pro-Vice Chancellor',
    });
  }

  return baseFields;
}
