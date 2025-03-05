# SEC Filings Downloader

A web application that allows you to search for company SEC filings by ticker symbol and download them. The application shows filings from the past 9 months by default, sorted from most recent to oldest.

## Features

- Search companies by ticker symbol
- Filter by filing types (10-K, 10-Q, 8-K, etc.)
- Display only the 10 most recent filings per type
- Display filings from the past 9 months by default
- Group filings by month with clear headings
- Show release dates prominently in search results
- View and download SEC filings directly

## Setup and Installation

### Prerequisites

- [Node.js](https://nodejs.org/) (v14 or higher)
- npm (included with Node.js)

### Installation

1. Clone or download this repository
2. Navigate to the project directory in your terminal
3. Install dependencies:
   ```
   npm install
   ```

### Configuration

Create a `.env` file in the root directory with the following content:

```
SEC_USER_AGENT="YourCompanyName contact@yourcompany.com"
PORT=3000
```

**Important:** The SEC requires a valid User-Agent header that includes your company name and contact email. Replace the placeholder with your actual information.

### Running the Application

Start the development server:

```
npm run dev
```

This will start the server with nodemon, which automatically restarts when you make changes to your code.

For production use:

```
npm start
```

Open your browser and navigate to http://localhost:3000

## How It Works

This application works as follows:

1. The frontend makes requests to a Node.js/Express server
2. The server acts as a proxy to the SEC EDGAR API
3. The server adds the required User-Agent headers to the requests
4. The server limits responses to 10 most recent filings per type
5. The server adds delays to respect SEC API rate limits (10 requests per second)
6. The frontend displays the returned data in a user-friendly format

## Usage

1. Enter a ticker symbol in the search box
2. Select the filing types you're interested in
3. Click the "Search" button to initiate the search
4. View the results grouped by month
5. Click "View" to open a filing directly from the SEC website
6. Use "Download All Selected" to open all filings in new tabs

## SEC API Information

The SEC EDGAR API:
- Does not require an API key
- Requires a valid User-Agent header
- Has rate limits (10 requests per second)
- Documentation is available at https://www.sec.gov/edgar/sec-api-documentation

## Deployment to AWS Elastic Beanstalk

AWS Elastic Beanstalk provides an easy way to deploy and scale web applications. Follow these steps to deploy this application:

### Prerequisites for AWS Deployment

1. Create an [AWS account](https://aws.amazon.com/) if you don't have one
2. Install the [AWS CLI](https://aws.amazon.com/cli/)
3. Install the [Elastic Beanstalk CLI](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/eb-cli3-install.html)
4. Configure your AWS credentials:
   ```bash
   aws configure
   ```

### Preparing Your Application

1. Make sure your `package.json` includes the correct start script:
   ```json
   "scripts": {
     "start": "node server.js",
     "dev": "nodemon server.js"
   }
   ```

2. Create a `.ebignore` file (similar to `.gitignore`) to exclude unnecessary files:
   ```
   node_modules/
   .git/
   .env
   .DS_Store
   ```

3. Create a `Procfile` in the root directory:
   ```
   web: npm start
   ```

4. Create a `.elasticbeanstalk/config.yml` file (optional, will be created by the EB CLI if not present)

### Deployment Steps

1. Initialize your Elastic Beanstalk application:
   ```bash
   eb init
   ```
   - Select your region
   - Create a new application or select an existing one
   - Select Node.js as the platform
   - Choose whether to set up SSH for your instances

2. Create an environment and deploy your application:
   ```bash
   eb create sec-filings-downloader-env
   ```

3. Set your environment variables through the EB CLI:
   ```bash
   eb setenv SEC_USER_AGENT="YourCompanyName contact@yourcompany.com"
   ```
   Alternatively, you can set environment variables in the AWS Console:
   - Go to your Elastic Beanstalk environment
   - Navigate to Configuration > Software
   - Under "Environment properties", add your variables

4. Open your application:
   ```bash
   eb open
   ```

### Updating Your Application

After making changes to your code, deploy updates with:
```bash
eb deploy
```

### Monitoring and Troubleshooting

- View logs:
  ```bash
  eb logs
  ```

- SSH into your instance:
  ```bash
  eb ssh
  ```

- Check application status:
  ```bash
  eb health
  ```

### Cleanup

To avoid incurring charges, terminate your environment when not in use:
```bash
eb terminate sec-filings-downloader-env
```

## License

MIT