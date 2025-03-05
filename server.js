const express = require('express');
const axios = require('axios');
const path = require('path');
const app = express();
const port = process.env.PORT || 3000;

// Utility function for delay to respect rate limits
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

// Load environment variables
require('dotenv').config();

// Middleware to serve static files
app.use(express.static(path.join(__dirname, '.')));

// Your SEC User-Agent
const SEC_USER_AGENT = process.env.SEC_USER_AGENT || 'Example Company contact@example.com';

// Middleware to log requests
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// Proxy endpoint to get company information
app.get('/api/company/:ticker', async (req, res) => {
    try {
        const ticker = req.params.ticker.toUpperCase();
        
        console.log(`Fetching company info for ticker: ${ticker}`);
        
        // First, get CIK from ticker using the SEC endpoint
        await delay(100); // Respect SEC rate limit
        const tickerResponse = await axios.get('https://www.sec.gov/files/company_tickers.json', {
            headers: {
                'User-Agent': SEC_USER_AGENT
            }
        });
        
        const companiesData = tickerResponse.data;
        let foundCompany = null;
        
        // Find the company with the matching ticker
        for (const key in companiesData) {
            if (companiesData[key].ticker.toUpperCase() === ticker) {
                foundCompany = companiesData[key];
                break;
            }
        }
        
        if (!foundCompany) {
            return res.status(404).send(`No company found with ticker symbol: ${ticker}`);
        }
        
        // Format CIK with leading zeros
        const cik = foundCompany.cik_str.toString().padStart(10, '0');
        
        console.log(`Found company with CIK: ${cik}`);
        
        // Get company details using the CIK
        await delay(100); // Respect SEC rate limit
        const companyResponse = await axios.get(
            `https://data.sec.gov/submissions/CIK${cik}.json`,
            {
                headers: {
                    'User-Agent': SEC_USER_AGENT
                }
            }
        );
        
        // Extract relevant company information
        const companyData = companyResponse.data;
        const companyInfo = {
            name: companyData.name,
            cik: companyData.cik,
            sic: companyData.sic,
            sicDescription: companyData.sicDescription,
            exchanges: companyData.exchanges || [],
            fiscalYearEnd: companyData.fiscalYearEnd,
            stateOfIncorporation: companyData.stateOfIncorporation,
            phone: companyData.phone
        };
        
        console.log(`Successfully fetched company info for ${companyInfo.name}`);
        res.json(companyInfo);
    } catch (error) {
        console.error('Error fetching company information:', error.message);
        res.status(500).send(`Error fetching company information: ${error.message}`);
    }
});

// Proxy endpoint to get company filings
app.get('/api/filings/:cik', async (req, res) => {
    try {
        const cik = req.params.cik;
        const filingTypes = req.query.types ? req.query.types.split(',') : [];
        
        console.log(`Fetching filings for CIK: ${cik}`);
        console.log(`Requested filing types: ${filingTypes.join(', ') || 'All types'}`);
        
        // Add delay to respect rate limits
        await delay(100); // Respect SEC rate limit of 10 requests/second
        
        // Get filings using the CIK
        const response = await axios.get(
            `https://data.sec.gov/submissions/CIK${cik}.json`,
            {
                headers: {
                    'User-Agent': SEC_USER_AGENT
                }
            }
        );
        
        const data = response.data;
        
        // Enhanced logging to see the actual structure
        if (data.filings && data.filings.recent) {
            console.log('Filings data structure type:', typeof data.filings.recent);
            console.log('Is array?', Array.isArray(data.filings.recent));
            
            if (typeof data.filings.recent === 'object' && !Array.isArray(data.filings.recent)) {
                const keys = Object.keys(data.filings.recent);
                console.log('Object keys:', keys);
                
                // Sample the first few keys to see what they contain
                if (keys.length > 0) {
                    const sampleKey = keys[0];
                    console.log(`Sample key "${sampleKey}" type:`, typeof data.filings.recent[sampleKey]);
                    console.log(`Sample key "${sampleKey}" is array?`, Array.isArray(data.filings.recent[sampleKey]));
                    
                    if (Array.isArray(data.filings.recent[sampleKey])) {
                        console.log(`Sample key "${sampleKey}" length:`, data.filings.recent[sampleKey].length);
                        if (data.filings.recent[sampleKey].length > 0) {
                            console.log(`Sample key "${sampleKey}" first value:`, data.filings.recent[sampleKey][0]);
                        }
                    } else {
                        console.log(`Sample key "${sampleKey}" value:`, data.filings.recent[sampleKey]);
                    }
                }
            }
        }
        
        // Let's try to extract the filings with a new approach
        const extractedFilings = [];
        
        if (data.filings && data.filings.recent) {
            // Check if recent contains an array of accessionNumbers
            if (data.filings.recent.accessionNumber && Array.isArray(data.filings.recent.accessionNumber)) {
                console.log('Found accessionNumber array with', data.filings.recent.accessionNumber.length, 'entries');
                
                // Get all the arrays for the different properties
                const accessionNumbers = data.filings.recent.accessionNumber || [];
                const filingDates = data.filings.recent.filingDate || [];
                const forms = data.filings.recent.form || [];
                const primaryDocuments = data.filings.recent.primaryDocument || [];
                const reportDates = data.filings.recent.reportDate || [];
                
                // Create filing objects
                for (let i = 0; i < accessionNumbers.length; i++) {
                    extractedFilings.push({
                        accessionNumber: accessionNumbers[i],
                        filingDate: filingDates[i],
                        form: forms[i],
                        primaryDocument: primaryDocuments[i],
                        reportDate: reportDates[i],
                        cik: cik
                    });
                }
                
                console.log('Extracted', extractedFilings.length, 'filings from parallel arrays');
                
                // Check if filings have all required properties
                if (extractedFilings.length > 0) {
                    const requiredProps = ['form', 'filingDate', 'accessionNumber', 'primaryDocument'];
                    const firstFiling = extractedFilings[0];
                    console.log('First filing properties:');
                    for (const prop of requiredProps) {
                        console.log(`  ${prop}: ${firstFiling[prop] !== undefined ? 'present' : 'MISSING'} (${firstFiling[prop]})`);
                    }
                }
            }
        }
        
        // Sort all filings by filingDate descending
        extractedFilings.sort((a, b) => new Date(b.filingDate) - new Date(a.filingDate));

        // Group by form type and take top 10
        const filingsByType = {};
        extractedFilings.forEach(filing => {
            if (!filingsByType[filing.form]) {
                filingsByType[filing.form] = [];
            }
            filingsByType[filing.form].push(filing);
        });

        // Filter to selected types and limit to 10
        const limitedFilings = [];
        filingTypes.forEach(type => {
            if (filingsByType[type]) {
                limitedFilings.push(...filingsByType[type].slice(0, 10));
            }
        });

        // If no types specified, return all types limited to 10 each
        if (filingTypes.length === 0) {
            Object.values(filingsByType).forEach(filings => {
                limitedFilings.push(...filings.slice(0, 10));
            });
        }
        
        // Create a modified response with our extracted filings
        if (limitedFilings.length > 0) {
            const modifiedData = { ...data };
            modifiedData.filings = { ...data.filings };
            modifiedData.filings.recent = limitedFilings;
            
            console.log('Sending modified response with', limitedFilings.length, 'filings');
            return res.json(modifiedData);
        }
        
        // If we couldn't extract filings, send the original data
        console.log('Sending original response');
        res.json(data);
    } catch (error) {
        console.error('Error fetching filings:', error.message);
        console.error('Error stack:', error.stack);
        res.status(500).send(`Error fetching filings: ${error.message}`);
    }
});

// Proxy endpoint for fetching filing content
app.get('/api/filing-content', async (req, res) => {
    try {
        const url = req.query.url;
        
        if (!url) {
            return res.status(400).send('Missing URL parameter');
        }
        
        console.log(`Fetching filing content: ${url}`);
        
        // Add a timeout to prevent long-running requests
        await delay(100); // Respect SEC rate limit
        const response = await axios.get(url, {
            headers: {
                'User-Agent': SEC_USER_AGENT
            },
            timeout: 10000 // 10 second timeout
        });
        
        // Check if the response is HTML
        const contentType = response.headers['content-type'] || '';
        
        if (contentType.includes('text/html')) {
            res.send(response.data);
        } else {
            // If it's not HTML, it could be a PDF or other format
            res.status(415).send('Unsupported content type: ' + contentType);
        }
    } catch (error) {
        console.error('Error fetching filing content:', error.message);
        
        // Handle different error types
        if (error.code === 'ECONNABORTED') {
            res.status(504).send('Request timed out');
        } else if (error.response) {
            res.status(error.response.status).send(`Error: ${error.response.status} ${error.response.statusText}`);
        } else {
            res.status(500).send(`Error fetching filing content: ${error.message}`);
        }
    }
});

// Default route to serve the index.html file
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Start the server
app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
    console.log(`Using User-Agent: ${SEC_USER_AGENT}`);
});