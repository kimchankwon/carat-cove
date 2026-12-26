# Cloud saves are a button

The game must work with no connection, and a save must never be lost to a quiet overwrite.

The device save is the real one. The game contacts the server only after the person presses a cloud or Visit button, and logs in with Google at that point if needed. Each cloud save has an edition number. If the cloud's edition isn't the one this device last saw, the game shows both islands and asks which to keep.

**Considered**: saving to the cloud automatically. It checks the connection without being asked and makes two devices overwrite each other in ways that are hard to explain.

**Consequences**: a cloud save is only as fresh as the last press of the button.
