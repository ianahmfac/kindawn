import { calendarDaysBetween, isCalendarDateString } from '@/domain/age/calendar';
import { isValidTimeZone } from '@/domain/age/timezone';
import { err, ok, type Result } from '@/lib/result';

export type OnboardingValidationError =
  | 'required'
  | 'too_long'
  | 'invalid_date'
  | 'birth_date_future'
  | 'due_date_range'
  | 'invalid_timezone'
  | 'adult_required';

export type FieldErrors<Field extends string> = Partial<Record<Field, OnboardingValidationError>>;

export type ProfileInput = {
  displayName: string;
  adultConfirmed: boolean;
};

export type ChildInput = {
  name: string;
  birthDate: string;
  dueDate: string | null;
  sexForGrowth: 'male' | 'female' | '';
  timezone: string;
};

export type SexForGrowth = 'male' | 'female';

export type ValidChildInput = {
  name: string;
  birthDate: string;
  dueDate: string | null;
  sexForGrowth: SexForGrowth;
  timezone: string;
};

export function validateDisplayName(value: string): OnboardingValidationError | null {
  const trimmed = value.trim();
  if (!trimmed) return 'required';
  if (trimmed.length > 60) return 'too_long';
  return null;
}

export function validateProfileInput(
  input: ProfileInput,
): Result<
  { displayName: string; adultConfirmed: true },
  FieldErrors<'displayName' | 'adultConfirmed'>
> {
  const errors: FieldErrors<'displayName' | 'adultConfirmed'> = {};
  const nameError = validateDisplayName(input.displayName);
  if (nameError) errors.displayName = nameError;
  if (!input.adultConfirmed) errors.adultConfirmed = 'adult_required';
  if (Object.keys(errors).length > 0) return err(errors);
  return ok({ displayName: input.displayName.trim(), adultConfirmed: true });
}

export function validateSpaceName(value: string): Result<string, FieldErrors<'spaceName'>> {
  const trimmed = value.trim();
  if (!trimmed) return err({ spaceName: 'required' });
  if (trimmed.length > 60) return err({ spaceName: 'too_long' });
  return ok(trimmed);
}

export function validateChildInput(
  input: ChildInput,
  referenceDate: string,
): Result<ValidChildInput, FieldErrors<keyof ChildInput>> {
  const errors: FieldErrors<keyof ChildInput> = {};
  const name = input.name.trim();
  if (!name) errors.name = 'required';
  else if (name.length > 80) errors.name = 'too_long';

  const birthDate = input.birthDate.trim();
  const dueDate = input.dueDate?.trim() || null;
  const birthValid = isCalendarDateString(birthDate);
  if (!birthValid) {
    errors.birthDate = birthDate ? 'invalid_date' : 'required';
  } else if (
    isCalendarDateString(referenceDate) &&
    calendarDaysBetween(referenceDate, birthDate) > 1
  ) {
    errors.birthDate = 'birth_date_future';
  }

  if (dueDate !== null) {
    if (!isCalendarDateString(dueDate)) {
      errors.dueDate = 'invalid_date';
    } else if (birthValid) {
      const dayOffset = calendarDaysBetween(birthDate, dueDate);
      if (dayOffset < -21 || dayOffset > 140) {
        errors.dueDate = 'due_date_range';
      }
    }
  }

  if (input.sexForGrowth !== 'male' && input.sexForGrowth !== 'female') {
    errors.sexForGrowth = 'required';
  }

  const timezone = input.timezone.trim();
  if (!timezone) errors.timezone = 'required';
  else if (!isValidTimeZone(timezone)) errors.timezone = 'invalid_timezone';

  if (Object.keys(errors).length > 0) return err(errors);

  return ok({
    name,
    birthDate,
    dueDate,
    sexForGrowth: input.sexForGrowth as SexForGrowth,
    timezone,
  });
}

export function resolveDeviceTimeZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone && isValidTimeZone(zone)) return zone;
  } catch {
    // Fall through to the Indonesia default.
  }
  return 'Asia/Jakarta';
}
