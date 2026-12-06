# Aeries Query Trainer

A browser-based practice space for learning the basics of Aeries queries. Open
`index.html` in a browser to get started; no installation or account is needed.
All student records are fictional and stay in the browser.

Work through the challenges, use the hint if you get stuck, and run your query
to see its results. Progress lasts for the current page session.

The practice engine supports a deliberately small subset of Aeries Query:
`LIST STU` followed by one or more of `ID`, `FN`, `LN`, `GR`, and `SC`, with
an optional single `IF` condition. Conditions use an unquoted, single-word
value and one of `=`, `#`, `>`, `<`, `>=`, or `<=`, separated by spaces.
For example: `LIST STU FN LN GR IF GR = 12`. This is a learning aid, not a
replacement for Aeries or a complete implementation of its query language.
