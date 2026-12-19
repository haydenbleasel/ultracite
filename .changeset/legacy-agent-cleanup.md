---
"ultracite": patch
---

`ultracite init` now leaves legacy agent instructions and retired hooks outside the project untouched. A linked directory could previously cause cleanup to remove a file in another project when removing Ultracite's rules or hooks left the file empty.
