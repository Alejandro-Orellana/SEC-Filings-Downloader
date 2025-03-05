document.addEventListener('DOMContentLoaded', function() {
    const tickerInput = document.getElementById('ticker-input');
    const searchBtn = document.getElementById('search-btn');
    const filingTableBody = document.getElementById('filing-table-body');
    const filingTable = document.getElementById('filing-table');
    const companyInfo = document.getElementById('company-info');
    const companyName = document.getElementById('company-name');
    const companyCik = document.getElementById('company-cik');
    const companyExchange = document.getElementById('company-exchange');
    const loader = document.getElementById('loader');
    const errorMessage = document.getElementById('error-message');
    const noResults = document.getElementById('no-results');
    const downloadAllBtn = document.getElementById('download-all-btn');
    const filingPeriodInfo = document.getElementById('filing-period-info');
    const keywordInput = document.getElementById('keyword-input');
    
    // SEC API requires a User-Agent header
    // This will be handled by our Node.js proxy server
    
    // Get selected filing types
    function getSelectedFilingTypes() {
        const checkboxes = document.querySelectorAll('.checkbox-item input[type="checkbox"]:checked');
        return Array.from(checkboxes).map(checkbox => checkbox.value);
    }
    
    // Display filing results
    function displayFilings(filings, keyword = null) {
        filingTableBody.innerHTML = '';
        
        if (!filings || filings.length === 0) {
            filingTable.style.display = 'none';
            noResults.style.display = 'block';
            downloadAllBtn.style.display = 'none';
            filingPeriodInfo.style.display = 'none';
            return;
        }
        
        // Log the filings before filtering
        console.log('Displaying filings:', filings);
        console.log('First filing sample:', filings[0]);
        
        // Filter filings from the past 9 months
        const today = new Date();
        const nineMonthsAgo = new Date();
        nineMonthsAgo.setMonth(today.getMonth() - 9);
        
        console.log('Filtering filings from past 9 months (after', nineMonthsAgo.toISOString(), ')');
        
        const recentFilings = filings.filter(filing => {
            if (!filing.filingDate) {
                console.log('Filing missing filingDate:', filing);
                return false;
            }
            
            const filingDate = new Date(filing.filingDate);
            
            if (isNaN(filingDate.getTime())) {
                console.log('Invalid filing date:', filing.filingDate);
                return false;
            }
            
            const isRecent = filingDate >= nineMonthsAgo;
            if (!isRecent) {
                console.log('Filing too old:', filing.filingDate);
            }
            return isRecent;
        });
        
        console.log('Filings after date filtering:', recentFilings.length);
        
        // Sort by date (most recent first)
        recentFilings.sort((a, b) => {
            return new Date(b.filingDate) - new Date(a.filingDate);
        });
        
        // Group filings by month
        const filingsByMonth = {};
        recentFilings.forEach(filing => {
            const date = new Date(filing.filingDate);
            const monthYear = `${date.toLocaleString('default', { month: 'long' })} ${date.getFullYear()}`;
            
            if (!filingsByMonth[monthYear]) {
                filingsByMonth[monthYear] = [];
            }
            
            filingsByMonth[monthYear].push(filing);
        });
        
        // Display filings grouped by month
        Object.keys(filingsByMonth).forEach(monthYear => {
            // Add month heading
            const monthHeading = document.createElement('tr');
            monthHeading.innerHTML = `
                <td colspan="4" style="background-color: #eaf2f8; font-weight: bold; padding: 10px 15px;">
                    ${monthYear}
                </td>
            `;
            filingTableBody.appendChild(monthHeading);
            
            // Add filings for this month
            filingsByMonth[monthYear].forEach(filing => {
                const row = document.createElement('tr');
                
                // Format date to show day
                const filingDate = new Date(filing.filingDate);
                const formattedDate = filingDate.toLocaleDateString('en-US', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                });
                
                // Create document URL based on SEC format
                let documentUrl = '#';
                if (filing.accessionNumber && filing.primaryDocument) {
                    const accessionNumber = filing.accessionNumber.replace(/-/g, '');
                    documentUrl = `https://www.sec.gov/Archives/edgar/data/${filing.cik}/${accessionNumber}/${filing.primaryDocument}`;
                }
                
                // Add special class for keyword matched filings
                let rowClass = '';
                if (keyword && filing.keywordMatch) {
                    rowClass = 'filing-item-match';
                }
                
                row.innerHTML = `
                    <td class="${rowClass}">${filing.form || 'Unknown'}</td>
                    <td style="font-weight: bold;">${formattedDate}</td>
                    <td>${filing.reportDate ? `Report for period ending ${filing.reportDate}` : filing.description || filing.form || 'No description'}</td>
                    <td>
                        <a href="${documentUrl}" class="filing-link" target="_blank">View</a>
                    </td>
                `;
                
                filingTableBody.appendChild(row);
                
                // Add keyword match context if available
                if (keyword && filing.keywordMatch && filing.keywordMatch.context) {
                    const contextRow = document.createElement('tr');
                    contextRow.className = 'filing-context-row';
                    
                    // Highlight the keyword in the context
                    const highlightedContext = highlightKeyword(filing.keywordMatch.context, keyword);
                    
                    contextRow.innerHTML = `
                        <td colspan="4" class="filing-content-preview">
                            ${highlightedContext}
                        </td>
                    `;
                    
                    filingTableBody.appendChild(contextRow);
                }
            });
        });
        
        // Display a message if no recent filings are found
        if (recentFilings.length === 0) {
            const noRecentRow = document.createElement('tr');
            noRecentRow.innerHTML = `
                <td colspan="4" style="text-align: center; padding: 20px;">
                    No filings found in the past 9 months. Showing all available filings below.
                </td>
            `;
            filingTableBody.appendChild(noRecentRow);
            
            // Display all filings instead
            filings.sort((a, b) => {
                return new Date(b.filingDate || '2000-01-01') - new Date(a.filingDate || '2000-01-01');
            });
            
            filings.forEach(filing => {
                const row = document.createElement('tr');
                
                // Handle possibly missing filingDate
                const filingDate = filing.filingDate ? new Date(filing.filingDate) : new Date();
                const formattedDate = filing.filingDate ? filingDate.toLocaleDateString('en-US', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                }) : 'Unknown date';
                
                // Create document URL based on SEC format
                let documentUrl = '#';
                if (filing.accessionNumber && filing.primaryDocument) {
                    const accessionNumber = filing.accessionNumber.replace(/-/g, '');
                    documentUrl = `https://www.sec.gov/Archives/edgar/data/${filing.cik}/${accessionNumber}/${filing.primaryDocument}`;
                }
                
                // Add special class for keyword matched filings
                let rowClass = '';
                if (keyword && filing.keywordMatch) {
                    rowClass = 'filing-item-match';
                }
                
                row.innerHTML = `
                    <td class="${rowClass}">${filing.form || 'Unknown'}</td>
                    <td style="font-weight: bold;">${formattedDate}</td>
                    <td>${filing.reportDate ? `Report for period ending ${filing.reportDate}` : filing.description || filing.form || 'No description'}</td>
                    <td>
                        <a href="${documentUrl}" class="filing-link" target="_blank">View</a>
                    </td>
                `;
                
                filingTableBody.appendChild(row);
                
                // Add keyword match context if available
                if (keyword && filing.keywordMatch && filing.keywordMatch.context) {
                    const contextRow = document.createElement('tr');
                    contextRow.className = 'filing-context-row';
                    
                    // Highlight the keyword in the context
                    const highlightedContext = highlightKeyword(filing.keywordMatch.context, keyword);
                    
                    contextRow.innerHTML = `
                        <td colspan="4" class="filing-content-preview">
                            ${highlightedContext}
                        </td>
                    `;
                    
                    filingTableBody.appendChild(contextRow);
                }
            });
        }
        
        filingTable.style.display = 'table';
        noResults.style.display = 'none';
        downloadAllBtn.style.display = 'block';
        filingPeriodInfo.style.display = 'block';
    }
    
    // Function to highlight keywords in text
    function highlightKeyword(text, keyword) {
        const regex = new RegExp(keyword, 'gi');
        return text.replace(regex, match => `<span class="keyword-match">${match}</span>`);
    }
    
    // Display company information
    function displayCompanyInfo(company) {
        companyName.textContent = company.name;
        companyCik.textContent = company.cik;
        companyExchange.textContent = company.exchanges && company.exchanges.length > 0 ? 
            company.exchanges.join(', ') : 'N/A';
        companyInfo.style.display = 'block';
    }
    
    // Display error message
    function displayError(message) {
        errorMessage.textContent = message;
        errorMessage.style.display = 'block';
        
        // Hide after 5 seconds
        setTimeout(() => {
            errorMessage.style.display = 'none';
        }, 5000);
    }
    
    // Clear results
    function clearResults() {
        filingTableBody.innerHTML = '';
        filingTable.style.display = 'none';
        companyInfo.style.display = 'none';
        noResults.style.display = 'none';
        downloadAllBtn.style.display = 'none';
        errorMessage.style.display = 'none';
        filingPeriodInfo.style.display = 'none';
    }
    
    // Fetch company information by ticker
    async function fetchCompanyInfo(ticker) {
        try {
            // Call our proxy server to get company information
            const response = await fetch(`/api/company/${ticker}`);
            
            if (!response.ok) {
                throw new Error(`HTTP error ${response.status}: ${await response.text()}`);
            }
            
            const data = await response.json();
            return data;
        } catch (error) {
            console.error('Error fetching company info:', error);
            throw new Error(`Failed to fetch company information: ${error.message}`);
        }
    }
    
    // Fetch company filings
    async function fetchFilings(cik, filingTypes) {
        try {
            // Format CIK to ensure it's in the correct format
            const formattedCik = cik.toString().padStart(10, '0');
            
            console.log('Fetching filings for CIK:', formattedCik);
            console.log('Selected filing types:', filingTypes);
            
            // Call our proxy server to get filings with filing types as query parameter
            const response = await fetch(`/api/filings/${formattedCik}?types=${encodeURIComponent(filingTypes.join(','))}`);
            
            if (!response.ok) {
                throw new Error(`HTTP error ${response.status}: ${await response.text()}`);
            }
            
            const data = await response.json();
            console.log('Raw API response:', data);
            
            // Check if filings data exists
            if (!data.filings || !data.filings.recent) {
                console.warn('No filings data found:', data);
                return [];
            }
            
            console.log('Filings recent type:', typeof data.filings.recent);
            console.log('Filings recent is array:', Array.isArray(data.filings.recent));
            
            // Direct access if data.filings.recent is already an array of filing objects
            if (Array.isArray(data.filings.recent)) {
                console.log('Found filings array with', data.filings.recent.length, 'entries');
                
                // Make sure all filings have the cik property for URL construction
                return data.filings.recent.map(filing => ({
                    ...filing,
                    cik: formattedCik
                }));
            }
            
            // If we get here, we couldn't process the data
            console.error('Unexpected filings data format:', data.filings.recent);
            return [];
        } catch (error) {
            console.error('Error fetching filings:', error);
            throw new Error(`Failed to fetch filings: ${error.message}`);
        }
    }
    
    // Search filings by keyword
    async function searchFilingsByKeyword(filings, keyword) {
        const keywordLower = keyword.toLowerCase();
        const matchingFilings = [];
        
        // Create a progress bar for long searches
        const progressElement = document.createElement('div');
        progressElement.className = 'search-progress';
        progressElement.innerHTML = `
            <p>Searching filings for "${keyword}"...</p>
            <progress id="search-progress" value="0" max="${filings.length}"></progress>
            <p id="progress-text">0/${filings.length} filings searched</p>
        `;
        
        document.getElementById('results-container').prepend(progressElement);
        const progressBar = document.getElementById('search-progress');
        const progressText = document.getElementById('progress-text');
        
        for (let i = 0; i < filings.length; i++) {
            const filing = filings[i];
            
            try {
                // Update progress
                progressBar.value = i;
                progressText.textContent = `${i}/${filings.length} filings searched`;
                
                // Check if the filing form or description contains the keyword (easy check first)
                if (filing.form.toLowerCase().includes(keywordLower) || 
                    (filing.description && filing.description.toLowerCase().includes(keywordLower))) {
                    filing.keywordMatch = { inMetadata: true };
                    matchingFilings.push(filing);
                    continue;
                }
                
                // For 8-K filings, also check their content if we have an accession number
                if (filing.form === '8-K' && filing.accessionNumber && filing.primaryDocument) {
                    // Create the URL to fetch the filing content
                    const accessionNumber = filing.accessionNumber.replace(/-/g, '');
                    const documentUrl = `https://www.sec.gov/Archives/edgar/data/${filing.cik}/${accessionNumber}/${filing.primaryDocument}`;
                    
                    // Fetch the content
                    const response = await fetch(`/api/filing-content?url=${encodeURIComponent(documentUrl)}`);
                    
                    if (response.ok) {
                        const content = await response.text();
                        
                        // Check if content contains the keyword
                        if (content.toLowerCase().includes(keywordLower)) {
                            // Find the context around the keyword match
                            const match = findKeywordContext(content, keyword);
                            filing.keywordMatch = {
                                inContent: true,
                                context: match
                            };
                            matchingFilings.push(filing);
                        }
                    }
                }
            } catch (err) {
                console.error(`Error searching filing ${filing.accessionNumber}:`, err);
            }
        }
        
        // Remove progress element
        progressElement.remove();
        
        return matchingFilings;
    }
    
    // Find context around keyword match
    function findKeywordContext(content, keyword) {
        const keywordIndex = content.toLowerCase().indexOf(keyword.toLowerCase());
        
        if (keywordIndex === -1) return null;
        
        // Get about 100 characters before and after the keyword
        const startPos = Math.max(0, keywordIndex - 100);
        const endPos = Math.min(content.length, keywordIndex + keyword.length + 100);
        
        let contextText = content.substring(startPos, endPos);
        
        // Add ellipsis if we're not at the beginning or end
        if (startPos > 0) contextText = '...' + contextText;
        if (endPos < content.length) contextText = contextText + '...';
        
        return contextText;
    }
    
    // Search company and display results
    async function performSearch() {
        const ticker = tickerInput.value.trim();
        const keyword = keywordInput.value.trim();
        
        if (!ticker) {
            displayError('Please enter a ticker symbol.');
            return;
        }
        
        clearResults();
        loader.style.display = 'block';
        
        try {
            // Fetch company information
            const company = await fetchCompanyInfo(ticker);
            displayCompanyInfo(company);
            
            // Get selected filing types and fetch filings
            const selectedFilingTypes = getSelectedFilingTypes();
            console.log('Selected filing types:', selectedFilingTypes);
            
            // Add debugging before fetching
            console.log('Fetching filings for CIK:', company.cik);
            
            const filings = await fetchFilings(company.cik, selectedFilingTypes);
            
            // Add debugging after fetching
            console.log('Received filings:', filings);
            console.log('Number of filings:', filings.length);
            if (filings.length > 0) {
                console.log('First filing:', filings[0]);
            }
            
            // If keyword is provided, filter filings by content
            if (keyword) {
                console.log(`Searching for keyword: "${keyword}"`);
                const filteredFilings = await searchFilingsByKeyword(filings, keyword);
                console.log(`Found ${filteredFilings.length} filings containing "${keyword}"`);
                displayFilings(filteredFilings, keyword);
            } else {
                displayFilings(filings);
            }
        } catch (error) {
            console.error('Error in performSearch:', error);
            displayError(error.message);
        } finally {
            loader.style.display = 'none';
        }
    }

    // Event listeners
    searchBtn.addEventListener('click', performSearch);
    
    // Handle Enter key in the input field
    tickerInput.addEventListener('keypress', function(event) {
        if (event.key === 'Enter') {
            searchBtn.click();
        }
    });
    
    // Handle Enter key in the keyword input field
    keywordInput.addEventListener('keypress', function(event) {
        if (event.key === 'Enter' && tickerInput.value.trim()) {
            searchBtn.click();
        }
    });
    
    /*
    // Handle filing type checkbox changes
    document.querySelectorAll('.checkbox-item input[type="checkbox"]').forEach(checkbox => {
        checkbox.addEventListener('change', function() {
            if (companyName.textContent !== 'Company Name') {
                performSearch();
            }
        });
    });
    */
    
    // Handle download all button
    downloadAllBtn.addEventListener('click', function() {
        const links = document.querySelectorAll('.filing-link');
        
        if (links.length === 0) {
            displayError('No filings to download.');
            return;
        }
        
        // Open each link in a new tab
        links.forEach(link => {
            window.open(link.href, '_blank');
        });
    });
});