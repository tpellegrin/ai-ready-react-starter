# Recipe: upload files

```bash
pnpm gen feature receipts --entity Receipt --pattern upload
pnpm gen feature attachments --entity Attachment --pattern upload --parent invoices
```

The first is a list of files with a way to add one. The second keeps the
files of one record (`/invoices/:id/attachments`); put it next to that record
in the view, because features do not import each other:

```tsx
<InvoiceRecord id={id} … />
<AttachmentsUploads parentId={id} />
```

## Make it yours

- `…_TYPES` and `…_MAX_BYTES` in `model.ts` say what is accepted. They only
  spare people a wait: a file name and its type can be anything, so the
  server must check both, and answer 413, 415 or 422.
- `components/…Uploads` shows the list. Downloading, renaming or deleting a
  file is up to your API; for deletion, see
  [collections](collections.md#deleting).
- A file that belongs to a form ("photo of the damage") is chosen with
  `FileInput` and sent with the form: `body: toFormData({ name, photo })`.

## The API it expects

| Request                                                | Answer                          |
| ------------------------------------------------------ | ------------------------------- |
| `GET /invoices/:id/attachments`                        | the files, newest first         |
| `POST /invoices/:id/attachments`, multipart, in `file` | the stored file, as in the list |

## How it behaves

- `apiClient.request({ body: toFormData({ file }) })` sends
  `multipart/form-data`. Do not set `Content-Type`: only the browser knows the
  boundary between the parts.
- Ordinary requests give up after 15 seconds, uploads after five minutes
  (`timeoutMs` in `api.ts`).
- "Cancel" stops sending. The file may have arrived all the same, so the list
  is loaded again and shows what the server has.
- "Try again" sends the same file; nobody has to pick it twice.
- There is no percentage. `fetch` does not report how much it has sent, and an
  invented number is worse than none. If large files are your core business,
  resumable uploads from a maintained library are worth a
  [decision](../decisions/README.md#changing-the-architecture).

## Test

The generated tests choose, refuse, cancel and retry a file against the fake
API. In a browser: `page.getByLabel('Add a file').setInputFiles(path)`.
