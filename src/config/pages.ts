/**
 * pages — the plan's DESIGNED public pages as data: ONE spec per page (`orchestrator/pagespec.py`), generated
 * from plan + structure. Its parts are in the plural (sources with their role, creates, selections,
 * counters, previews, extras); `src/config/entries.ts` and `src/config/lists.ts` are VIEWS of it.
 */
import type { PageSpec } from '@/lib/journey/pageSpec';

/** slug → the page's spec. Empty when the plan has no designed page shape. */
export const PAGES: Record<string, PageSpec> = {
  "probestunde-buchen": {
    "slug": "probestunde-buchen",
    "shape": "entry",
    "frame": {
      "link": null
    },
    "sources": [
      {
        "role": "subject",
        "entity": "lehrkraefte",
        "parentRef": null,
        "mode": "all",
        "conditions": [
          {
            "field": "aktiv",
            "value": true
          }
        ],
        "maxRecords": null,
        "title": "nachname",
        "body": [
          "vorname"
        ],
        "scopedByDoor": false
      },
      {
        "role": "entries",
        "entity": "probestunden_buchungen",
        "columns": [
          "termin",
          "status"
        ],
        "by": "shown",
        "ref": "lehrkraft"
      },
      {
        "role": "display",
        "entity": "sperrzeiten",
        "columns": [
          "bezeichnung",
          "art",
          "startdatum",
          "enddatum"
        ],
        "title": "bezeichnung",
        "sort": "startdatum"
      }
    ],
    "creates": [
      {
        "role": "main",
        "entity": "probestunden_buchungen",
        "fields": [
          {
            "key": "instrument",
            "required": true
          },
          {
            "key": "zeitfenster",
            "required": true,
            "pick": {
              "entity": "probestundenzeiten",
              "title": "startzeit"
            }
          },
          {
            "key": "termin",
            "required": true
          },
          {
            "key": "schueler_vorname",
            "required": true
          },
          {
            "key": "schueler_nachname",
            "required": true
          },
          {
            "key": "geburtsdatum",
            "required": true
          },
          {
            "key": "vorkenntnisse",
            "required": true
          },
          {
            "key": "bisher_gespielt",
            "required": false,
            "when": {
              "field": "vorkenntnisse",
              "values": [
                "fortgeschritten"
              ],
              "op": "in"
            }
          },
          {
            "key": "email",
            "required": true
          },
          {
            "key": "telefon",
            "required": true
          },
          {
            "key": "erziehungsberechtigter_vorname",
            "required": false
          },
          {
            "key": "erziehungsberechtigter_nachname",
            "required": false
          },
          {
            "key": "einverstaendnis",
            "required": false
          }
        ],
        "systemFields": [],
        "deviceFields": [],
        "keyField": null,
        "linkRef": null,
        "shownRef": "lehrkraft",
        "customBlocks": [
          {
            "id": "terminwahl",
            "kind": "input",
            "binds": "probestunden_buchungen.termin",
            "fields": [],
            "uses": [],
            "place": "after"
          }
        ]
      }
    ],
    "selections": [
      {
        "kind": "one",
        "field": "lehrkraft",
        "source": "lehrkraefte"
      }
    ],
    "counters": [],
    "previews": [],
    "extras": [],
    "reads": {
      "probestundenzeiten": [
        "startzeit",
        "lehrkraft"
      ],
      "lehrkraefte": [
        "aktiv"
      ],
      "probestunden_buchungen": [
        "lehrkraft"
      ]
    },
    "choices": [
      {
        "id": "booking",
        "on": {
          "part": "main",
          "field": null
        },
        "source": {
          "kind": "period",
          "from": "termin",
          "to": "termin",
          "unit": "time"
        },
        "taken": {
          "entity": "probestunden_buchungen",
          "per": "lehrkraft",
          "keys": [],
          "period": {
            "from": "termin",
            "to": "termin"
          },
          "free": {
            "statusField": "status",
            "freeKeys": [
              "storniert",
              "abgelehnt"
            ]
          },
          "skip": null
        },
        "max": {
          "each": 1,
          "stock": null,
          "perSend": null
        }
      },
      {
        "id": "pick:zeitfenster",
        "on": {
          "part": "main",
          "field": "zeitfenster"
        },
        "source": {
          "kind": "records",
          "entity": "probestundenzeiten",
          "title": "startzeit",
          "narrow": {
            "via": "lehrkraft",
            "on": "subject"
          }
        },
        "taken": null,
        "max": {
          "each": null,
          "stock": null,
          "perSend": null
        }
      }
    ]
  }
};
