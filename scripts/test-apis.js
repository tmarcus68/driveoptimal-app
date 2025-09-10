#!/usr/bin/env node

/**
 * API Testing Script
 * 
 * This script will test the official API endpoints once we receive our API keys.
 * It will verify that we can successfully connect to and retrieve data from:
 * 1. LTA DataMall APIs
 * 2. NEA APIs
 */

// Import required modules
const https = require('https');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config();

// API endpoints to test
const TEST_ENDPOINTS = {
  // LTA DataMall APIs
  lta: [
    {
      name: 'Traffic Incidents',
      url: 'http://datamall2.mytransport.sg/ltaodataservice/TrafficIncidents',
      method: 'GET',
      frequency: '2min'
    },
    {
      name: 'Traffic Speed Bands',
      url: 'http://datamall2.mytransport.sg/ltaodataservice/TrafficSpeedBands',
      method: 'GET',
      frequency: '5min'
    },
    {
      name: 'VMS/EMAS',
      url: 'http://datamall2.mytransport.sg/ltaodataservice/VMS',
      method: 'GET',
      frequency: '2min'
    },
    {
      name: 'Traffic Images',
      url: 'http://datamall2.mytransport.sg/ltaodataservice/Traffic-Images',
      method: 'GET',
      frequency: '1-5min'
    }
  ],

  // NEA APIs
  nea: [
    {
      name: 'Temperature',
      url: 'https://api.data.gov.sg/v1/environment/air-temperature',
      method: 'GET',
      frequency: '1min'
    },
    {
      name: 'Humidity',
      url: 'https://api.data.gov.sg/v1/environment/relative-humidity',
      method: 'GET',
      frequency: '1min'
    },
    {
      name: 'Precipitation/Rainfall',
      url: 'https://api.data.gov.sg/v1/environment/rainfall',
      method: 'GET',
      frequency: '1min'
    },
    {
      name: 'Wind Direction',
      url: 'https://api.data.gov.sg/v1/environment/wind-direction',
      method: 'GET',
      frequency: '5min'
    },
    {
      name: '2-hour Weather Forecast',
      url: 'https://api.data.gov.sg/v1/environment/2-hour-weather-forecast',
      method: 'GET',
      frequency: '30min'
    },
    {
      name: '24-hour Weather Forecast',
      url: 'https://api.data.gov.sg/v1/environment/24-hour-weather-forecast',
      method: 'GET',
      frequency: '24-hour'
    }
  ]
};

/**
 * Make an HTTP request to test an API endpoint
 * @param {Object} endpoint - The endpoint configuration
 * @returns {Promise} - Promise that resolves with the response data
 */
function testEndpoint(endpoint) {
  return new Promise((resolve, reject) => {
    const options = {
      method: endpoint.method,
      headers: {
        'User-Agent': 'DriveOptimal-Test-Script/1.0'
      }
    };

    // Add authentication headers if needed
    if (endpoint.name.includes('LTA')) {
      options.headers['AccountKey'] = process.env.LTA_DATAMALL_ACCOUNT_KEY || 'YOUR_LTA_ACCOUNT_KEY_HERE';
    } else if (endpoint.name.includes('NEA') || endpoint.url.includes('data.gov.sg')) {
      // NEA APIs use a different header
      options.headers['api-key'] = process.env.NEA_API_KEY || 'YOUR_NEA_API_KEY_HERE';
    }

    const req = https.request(endpoint.url, options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          resolve({
            endpoint: endpoint.name,
            status: res.statusCode,
            data: jsonData,
            success: res.statusCode >= 200 && res.statusCode < 300
          });
        } catch (error) {
          resolve({
            endpoint: endpoint.name,
            status: res.statusCode,
            data: data,
            success: res.statusCode >= 200 && res.statusCode < 300,
            error: 'Failed to parse JSON response'
          });
        }
      });
    });

    req.on('error', (error) => {
      reject({
        endpoint: endpoint.name,
        error: error.message,
        success: false
      });
    });

    req.end();
  });
}

/**
 * Test all API endpoints
 */
async function testAllEndpoints() {
  console.log('Starting API endpoint tests...\n');

  const results = {
    lta: [],
    nea: []
  };

  // Test LTA endpoints
  console.log('Testing LTA DataMall APIs...\n');
  for (const endpoint of TEST_ENDPOINTS.lta) {
    try {
      console.log(`Testing: ${endpoint.name}`);
      const result = await testEndpoint(endpoint);
      results.lta.push(result);

      if (result.success) {
        console.log(`  ✓ Success (${result.status})`);
        // Log first item of data as example
        if (result.data && result.data.value && result.data.value.length > 0) {
          console.log(`    Sample data: ${JSON.stringify(result.data.value[0], null, 2)}`);
        }
      } else {
        console.log(`  ✗ Failed (${result.status})`);
        if (result.error) {
          console.log(`    Error: ${result.error}`);
        }
      }
      console.log('');
    } catch (error) {
      console.log(`  ✗ Error: ${error.message}\n`);
      results.lta.push({
        endpoint: endpoint.name,
        error: error.message,
        success: false
      });
    }
  }

  // Test NEA endpoints
  console.log('Testing NEA APIs...\n');
  for (const endpoint of TEST_ENDPOINTS.nea) {
    try {
      console.log(`Testing: ${endpoint.name}`);
      const result = await testEndpoint(endpoint);
      results.nea.push(result);

      if (result.success) {
        console.log(`  ✓ Success (${result.status})`);
        // Log metadata as example
        if (result.data && result.data.api_info) {
          console.log(`    API Info: ${JSON.stringify(result.data.api_info, null, 2)}`);
        }
      } else {
        console.log(`  ✗ Failed (${result.status})`);
        if (result.error) {
          console.log(`    Error: ${result.error}`);
        }
      }
      console.log('');
    } catch (error) {
      console.log(`  ✗ Error: ${error.message}\n`);
      results.nea.push({
        endpoint: endpoint.name,
        error: error.message,
        success: false
      });
    }
  }

  // Save results to file
  const timestamp = new Date().toISOString();
  const resultsFile = path.join(__dirname, '..', 'DOCS', 'API_TEST_RESULTS.md');

  let report = `# API Test Results\n\n`;
  report += `Tested on: ${timestamp}\n\n`;

  report += `## LTA DataMall APIs\n\n`;
  for (const result of results.lta) {
    report += `### ${result.endpoint}\n`;
    report += `- Status: ${result.success ? '✓ Success' : '✗ Failed'}${result.status ? ` (${result.status})` : ''}\n`;
    if (result.error) {
      report += `- Error: ${result.error}\n`;
    }
    if (result.data) {
      report += `- Response: ${JSON.stringify(result.data).substring(0, 200)}${JSON.stringify(result.data).length > 200 ? '...' : ''}\n`;
    }
    report += '\n';
  }

  report += `## NEA APIs\n\n`;
  for (const result of results.nea) {
    report += `### ${result.endpoint}\n`;
    report += `- Status: ${result.success ? '✓ Success' : '✗ Failed'}${result.status ? ` (${result.status})` : ''}\n`;
    if (result.error) {
      report += `- Error: ${result.error}\n`;
    }
    if (result.data) {
      report += `- Response: ${JSON.stringify(result.data).substring(0, 200)}${JSON.stringify(result.data).length > 200 ? '...' : ''}\n`;
    }
    report += '\n';
  }

  fs.writeFileSync(resultsFile, report);
  console.log(`Test results saved to: ${resultsFile}`);

  return results;
}

// Run the tests if this script is executed directly
if (require.main === module) {
  testAllEndpoints()
    .then(() => {
      console.log('API testing completed.');
    })
    .catch((error) => {
      console.error('API testing failed:', error);
      process.exit(1);
    });
}

module.exports = {
  testEndpoint,
  testAllEndpoints,
  TEST_ENDPOINTS
};