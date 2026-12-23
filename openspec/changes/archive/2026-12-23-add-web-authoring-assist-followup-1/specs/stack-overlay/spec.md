# Spec Delta

## Purpose
Regression scenarios for the stack-overlay capability, found by the verifier in add-web-authoring-assist.

## ADDED Requirements

### Requirement: Text typed while the saved draft is read is kept — feedback FB-001
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: Text typed while the saved draft is read is kept
- **WHEN** the rounds end with a saved draft and a clean editor, and the person types in the Flow text while the read of that version is still in flight
- **THEN** the typed text stays in the editor, the panel's status is the held text of that version and the button Load the draft shows

### Requirement: A failed read of the draft never says it is in the editor — feedback FB-002
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: A failed read of the draft never says it is in the editor
- **WHEN** the rounds end with a saved draft, the editor is clean and the read of that version answers 503
- **THEN** the panel shows one alert with the fixed text, no text that says the draft is in the editor, the status `The draft is saved as version <n>. It could not be loaded.` and the button Load the draft, which loads the draft when the next read succeeds

### Requirement: The description box shows the whole of a short description — feedback FB-003
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: The description box shows the whole of a short description
- **WHEN** a description of about 200 characters is in the box at 1366 px and at 390 px wide
- **THEN** the box is tall enough to show all of its text without scrolling inside it (its scrollHeight is not more than its clientHeight), and an empty box is as high as before
