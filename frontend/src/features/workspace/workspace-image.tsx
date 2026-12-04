import { useState, type FormEvent } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { updateWorkspaceImage } from "./api.ts"

export function WorkspaceImage({ workspaceId, image, editable, onSaved }: {
  workspaceId: string
  image: string | null
  editable: boolean
  onSaved: () => Promise<unknown>
}) {
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ message: string; failed: boolean } | null>(null)

  async function save(file: File | null) {
    setBusy(true)
    setFeedback(null)
    try {
      if (file && (file.size > 256 * 1024 || !["image/png", "image/jpeg"].includes(file.type))) {
        throw new Error("Choose a PNG or JPEG image up to 256 KB.")
      }
      const data = file ? await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new Error("Unable to read the selected image."))
        reader.readAsDataURL(file)
      }) : null
      await updateWorkspaceImage(workspaceId, data)
      await onSaved()
      setFeedback({ message: file ? "Workspace image saved." : "Workspace image removed.", failed: false })
    } catch (cause) {
      setFeedback({ message: cause instanceof Error ? cause.message : "Unable to update the workspace image.", failed: true })
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const file = new FormData(form).get("image")
    if (file instanceof File && file.size > 0) {
      void save(file)
      form.reset()
    }
  }

  if (!image && !editable) return null
  return (
    <section className="grid gap-3" aria-label="Workspace image">
      {image ? <img className="size-16 rounded-md border object-cover" src={image} alt="Workspace image" /> : null}
      {editable ? (
        <form className="grid gap-2" onSubmit={submit}>
          <Field>
            <FieldLabel htmlFor="workspace-image">Workspace image</FieldLabel>
            <Input id="workspace-image" name="image" type="file" accept="image/png,image/jpeg" required disabled={busy} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="outline" disabled={busy}>Save image</Button>
            {image ? <Button type="button" variant="outline" disabled={busy} onClick={() => void save(null)}>Remove image</Button> : null}
          </div>
        </form>
      ) : null}
      {feedback?.failed ? (
        <Alert variant="destructive" role="alert"><AlertDescription>{feedback.message}</AlertDescription></Alert>
      ) : feedback ? <p role="status">{feedback.message}</p> : null}
    </section>
  )
}
