import { AbstractControl, FormArray, FormGroup } from '@angular/forms';

/**
 * Maps class-validator error strings (from backend 400 responses) to matching
 * Angular FormGroup controls by setting `{ serverError: message }` and marking touched.
 */
export function applyBackendValidationErrors(form: FormGroup, err: any): string[] {
  const errors: string[] = Array.isArray(err?.error?.errors)
    ? err.error.errors.filter((e: unknown): e is string => typeof e === 'string')
    : [];

  if (errors.length === 0) return [];

  const unmatched: string[] = [];
  const controlsMap = collectControls(form);

  for (const msg of errors) {
    const lower = msg.toLowerCase();
    let matchedControl: AbstractControl | null = null;

    for (const [name, control] of controlsMap.entries()) {
      const token = name.toLowerCase();
      if (
        lower.startsWith(`${token} `) ||
        lower.includes(` ${token} `) ||
        lower.includes(`property ${token} `)
      ) {
        matchedControl = control;
        break;
      }
    }

    if (matchedControl) {
      matchedControl.setErrors({ ...(matchedControl.errors || {}), serverError: msg });
      matchedControl.markAsTouched();
    } else {
      unmatched.push(msg);
    }
  }

  return unmatched;
}

function collectControls(
  group: FormGroup | FormArray,
  map = new Map<string, AbstractControl>(),
): Map<string, AbstractControl> {
  if (group instanceof FormGroup) {
    for (const [key, ctrl] of Object.entries(group.controls)) {
      if (ctrl instanceof FormGroup || ctrl instanceof FormArray) {
        collectControls(ctrl, map);
      } else {
        map.set(key, ctrl);
      }
    }
  } else if (group instanceof FormArray) {
    for (const ctrl of group.controls) {
      if (ctrl instanceof FormGroup || ctrl instanceof FormArray) {
        collectControls(ctrl, map);
      }
    }
  }
  return map;
}
