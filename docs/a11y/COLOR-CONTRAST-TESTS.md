# Color Contrast Tests

## Manual High-Contrast Theme Verification

To verify the high-contrast theme, we need to check the color combinations of all text and background elements on the page, and ensure that the contrast ratio between them is adequate.

### Test Cases

1. **Background and Text**
	* Test the background color and text color combination.
	* Check the contrast ratio using a tool like [Contrast-Checker](https://usefulutilities.com/contrast-checker/).
2. **Element-specific Tests**
	* Test each element's background and text color combination.
	* Check the contrast ratio using a tool like [Contrast-Checker](https://usefulutilities.com/contrast-checker/).

### Requirements

* The minimum contrast ratio should be 4.5:1 for normal text.
* The minimum contrast ratio should be 3:1 for larger text (18pt, or 14pt bold, or higher).

### Test Steps

1. Open the page in a browser with high-contrast mode enabled.
2. Check the background and text color combination using Contrast-Checker.
3. Record the contrast ratio readings for each element.
4. Compare the recorded contrast ratios with the minimum requirements.
5. If a contrast ratio is below the minimum, update the styling to meet the requirements.

### Example

/* Background and text color combination */
.background {
  background-color: #f2f2f2; /* Light gray */
  color: #333333; /* Dark gray */
}

/* Larger text (18pt or higher) */
body {
  font-size: 18px;
  font-family: Arial, sans-serif;
  color: #ff0000; /* Red */
  background-color: #ffffff; /* White */
}

### Notes

* Make sure to test the contrast ratio for each element, including buttons, links, icons, etc.
* Use a tool like [WAVE](https://wave.webAIM.org/) to test for accessibility issues.
