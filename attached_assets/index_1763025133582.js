import fetch from 'node-fetch';

/**
 * Fetches HTML content from a URL
 * @param {string} url - The URL to fetch
 * @returns {Promise<string>} The HTML content
 */
async function fetchURL(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  return await response.text();
}

/**
 * Extracts adData object from raw HTML
 * @param {string} html - Raw HTML content
 * @returns {object|null} Parsed adData object or null if not found
 */
function extractAdData(html) {
  // Look for Next.js RSC streaming format in script tags
  const scriptMatches = html.match(/<script[^>]*>self\.__next_f\.push\(\[1,".*?"\]\)<\/script>/gs);
  
  if (scriptMatches) {
    // Concatenate all streaming chunk content
    let combinedData = '';
    
    for (const scriptTag of scriptMatches) {
      // Extract the JSON array from self.__next_f.push([1, "..."])
      const pushMatch = scriptTag.match(/self\.__next_f\.push\(\[1,"(.*?)"\]\)/s);
      if (pushMatch && pushMatch[1]) {
        // Unescape the string (it's double-escaped in the script tag)
        let content = pushMatch[1];
        // Replace escaped backslashes and quotes
        content = content.replace(/\\\\/g, '\\');
        content = content.replace(/\\"/g, '"');
        combinedData += content;
      }
    }
    
    // Now look for adData in the combined streaming data
    // Use a more robust regex that handles nested objects
    const adDataMatch = combinedData.match(/"adData":(\{(?:[^{}]|\{[^{}]*\})*\})/);
    if (adDataMatch && adDataMatch[1]) {
      try {
        // Parse the adData JSON object
        let jsonString = adDataMatch[1];
        
        // Unescape unicode characters
        jsonString = jsonString.replace(/\\u([0-9a-fA-F]{4})/g, (match, hex) => {
          return String.fromCharCode(parseInt(hex, 16));
        });
        
        // Parse JSON
        const parsed = JSON.parse(jsonString);
        return parsed;
      } catch (error) {
        console.error('Failed to parse adData from streaming format:', error.message);
        // Log a snippet for debugging
        if (adDataMatch && adDataMatch[1]) {
          console.error('JSON snippet:', adDataMatch[1].substring(0, 200));
        }
      }
    }
  }
  
  // Fallback to old pattern for backwards compatibility
  const adDataPattern = /"adData":\{[^}]*(?:\{[^}]*\}[^}]*)*\}/g;
  const matches = html.match(adDataPattern);
  
  if (!matches || matches.length === 0) {
    return null;
  }
  
  // Take the longest match (most complete)
  const longestMatch = matches.reduce((a, b) => a.length > b.length ? a : b);
  
  try {
    // Wrap in curly braces to make valid JSON
    const jsonString = `{${longestMatch}}`;
    
    // Unescape unicode characters
    const unescaped = jsonString.replace(/\\u([0-9a-fA-F]{4})/g, (match, hex) => {
      return String.fromCharCode(parseInt(hex, 16));
    });
    
    // Parse JSON
    const parsed = JSON.parse(unescaped);
    return parsed.adData;
  } catch (error) {
    console.error('Failed to parse adData:', error.message);
    return null;
  }
}

/**
 * Converts HTML to plain text by removing tags and decoding entities
 * @param {string} html - HTML string
 * @returns {string} Plain text
 */
function htmlToText(html) {
  if (!html) return '';
  
  // Remove script and style tags and their content
  let text = html.replace(/<script[^>]*>.*?<\/script>/gi, '');
  text = text.replace(/<style[^>]*>.*?<\/style>/gi, '');
  
  // Convert common block elements to newlines
  text = text.replace(/<\/?(p|div|br|h1|h2|h3|h4|h5|h6|li)[^>]*>/gi, '\n');
  text = text.replace(/<\/ul>/gi, '\n');
  text = text.replace(/<ul[^>]*>/gi, '\n');
  
  // Remove all other HTML tags
  text = text.replace(/<[^>]+>/g, '');
  
  // Decode HTML entities
  text = text.replace(/&nbsp;/g, ' ');
  text = text.replace(/&amp;/g, '&');
  text = text.replace(/&lt;/g, '<');
  text = text.replace(/&gt;/g, '>');
  text = text.replace(/&quot;/g, '"');
  text = text.replace(/&#39;/g, "'");
  text = text.replace(/&mdash;/g, '—');
  text = text.replace(/&ndash;/g, '–');
  
  // Clean up excessive whitespace and newlines
  text = text.replace(/\n\s*\n\s*\n/g, '\n\n'); // Max 2 newlines
  text = text.replace(/[ \t]+/g, ' '); // Multiple spaces to single space
  text = text.trim();
  
  return text;
}

/**
 * Extracts the job posting text from HTML
 * @param {string} html - Raw HTML content
 * @returns {object} Object containing job posting sections
 */
function extractJobPostingText(html) {
  try {
    let jobPostingText = null;
    let aboutCompany = null;
    
    // Look for div with class="arb-rich-text job-posting-text"
    const jobPostingMatch = html.match(/<div[^>]*class="[^"]*arb-rich-text job-posting-text[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    if (jobPostingMatch && jobPostingMatch[1]) {
      jobPostingText = htmlToText(jobPostingMatch[1]);
    }
    
    // Look for section with class="mt-8 mb-8 about-company"
    const aboutCompanyMatch = html.match(/<section[^>]*class="[^"]*mt-8 mb-8 about-company[^"]*"[^>]*>([\s\S]*?)<\/section>/i);
    if (aboutCompanyMatch && aboutCompanyMatch[1]) {
      aboutCompany = htmlToText(aboutCompanyMatch[1]);
    }
    
    return {
      jobPostingText,
      aboutCompany
    };
  } catch (error) {
    console.error('Failed to extract job posting sections:', error.message);
    return {
      jobPostingText: null,
      aboutCompany: null
    };
  }
}

/**
 * Cleans the adData object by removing unwanted fields
 * @param {object} adData - Raw adData object
 * @returns {object} Cleaned adData object
 */
function cleanAdData(adData) {
  if (!adData) return null;
  
  // Remove compositeAdVector and other noise fields
  const { compositeAdVector, ...cleaned } = adData;
  
  // Clean up HTML fields - remove HTML tags if present
  if (cleaned.adTextHtml && typeof cleaned.adTextHtml === 'string') {
    // Keep as is - this might be a reference like "$1c"
    // If it's actual HTML, you could strip tags here
  }
  
  if (cleaned.employer?.descriptionHtml && typeof cleaned.employer.descriptionHtml === 'string') {
    // Keep as is - this might be a reference like "$1d"
  }
  
  return cleaned;
}

/**
 * Main function to fetch, extract, and output adData
 * @param {string} url - Job listing URL
 */
async function processJobListing(url) {
  try {
    console.log(`Fetching: ${url}\n`);
    
    // Fetch HTML
    const html = await fetchURL(url);
    
    // Extract adData
    const adData = extractAdData(html);
    
    if (!adData) {
      console.error('Error: Could not extract adData from HTML');
      return;
    }
    
    // Extract job posting sections
    const { jobPostingText, aboutCompany } = extractJobPostingText(html);
    
    // Clean adData
    const cleaned = cleanAdData(adData);
    
    // Add job posting sections to result
    const result = {
      ...cleaned,
      jobPostingText: jobPostingText,
      aboutCompany: aboutCompany
    };
    
    // Output as formatted JSON
    // console.log('✅ Extracted adData:\n');
    console.log(JSON.stringify(result, null, 2));
    
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

// CLI Usage
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log('Usage: node index.js <URL>');
  console.log('\nExample:');
  console.log('  node index.js https://arbeidsplassen.nav.no/stillinger/stilling/....');
  process.exit(1);
}

const url = args[0];
processJobListing(url);
