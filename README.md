# Swiggy Food Delivery Data Analysis

> Part of the portfolio of **Abdulazeem Shaikh** · [Portfolio & CV](https://lscmdigital.org/about/) · [LSCM Digital](https://lscmdigital.org) · [All projects](https://github.com/Fishcake-ui)

**Stack:** HTML, CSS, JavaScript, D3 v7 · Python (pandas, NumPy, SciPy, statsmodels)  
**Methods:** multiple regression, logistic modelling of low ratings, Kruskal-Wallis, chi-square · last-mile delivery performance

An interactive EDA dashboard for the Sapphire IQ Swiggy Food Delivery project (15,000 orders, 10 cities, 2025). It covers the four objectives in the brief: order and customer patterns, how orders relate to delivery performance, city and category comparisons, and ordering trends with recommendations. Every finding is backed by a statistical test computed in Python (pandas, NumPy, SciPy, statsmodels).

## Key findings

- **Orders:** 15,000 orders, ₹86.29 lakh delivered revenue, average order ₹611.92 (median ₹558.46), 3.99 average rating, 4.6% cancelled, 14.3% repeat customers.
- **Distance, not order value, drives delivery time:** +4.10 minutes per km (regression with city and hour, R² 0.73); order value has no effect (p = 0.37).
- **Delivery time is tied to satisfaction:** each extra 10 minutes lowers the rating by 0.12 stars and multiplies the odds of a rating of 3.5 or below by 1.55. Orders within 30 minutes average 4.21; over 60 minutes, 3.65.
- **Cities and categories perform alike:** no real differences in order value, delivery time, rating or cancellation (Kruskal-Wallis and chi-square, all p > 0.3).
- **Timing:** 44.7% of orders arrive between 6 pm and 10 pm, peaking at 8 pm; orders are spread evenly across the week; the category mix is the same at every time of day.

## Recommendations

1. Promise and protect a 45-minute delivery.
2. Price, cap or reroute orders beyond 8 km.
3. Staff riders for the 6 pm to 10 pm window.
4. Grow basket size with combos, since bigger orders do not slow delivery.
5. Build repeat ordering with a loyalty offer after a fast first delivery.
6. Investigate cancellation reasons (not in the data).

## Data notes

- Delivery time stops at 90 minutes (159 orders at exactly 90).
- Cancelled and returned orders still carry a delivery time and rating; they are kept in averages.
- Each of the 40 restaurants serves one category and appears in all 10 cities.
- One order has a discount larger than its order value.

## Repository layout

```
index.html         the dashboard
sw.css             styles
sw-core.js         formatting helpers and all calculations
sw-draw.js         charts and tables (D3 v7)
dash-shim.js       small runtime that loads the data and redraws on filter changes
data/              original CSV and the cleaned CSV with derived columns
outputs/stats.json results of the statistical tests
analysis/stats.py  Python script: cleaning, derived columns and all tests
Project_Brief.pdf  the original project brief
```

## Run it

```bash
python -m http.server 8000
# open http://localhost:8000
```

Or publish with **GitHub Pages**: Settings, Pages, Deploy from branch, `main`, `/ (root)`.

To regenerate the statistics:

```bash
pip install pandas numpy scipy statsmodels
python analysis/stats.py data/Swiggy_Food_Delivery_Data_Analysis.csv outputs
mv outputs/swiggy_clean.csv data/
```

## About the author

**Abdulazeem Shaikh**, Logistics Systems Developer and Student Researcher. BBA Logistics and Supply Chain Management, Symbiosis Skills and Professional University, Pune (2025 to 2028). Founder of [LSCM Digital](https://lscmdigital.org). Lean Six Sigma Master Black Belt.

- Portfolio and CV: [lscmdigital.org/about](https://lscmdigital.org/about/)
- LinkedIn: [abdulazeem-shaikh](https://www.linkedin.com/in/abdulazeem-shaikh)
- Email: abdulazeem.shaikh@lscmdigital.org

Built in December 2026 for a Sapphire IQ Business Analytics internship project brief.
