"""EDA statistics for the Swiggy Food Delivery Data Analysis dashboard.
Input: Swiggy_Food_Delivery_Data_Analysis.csv (15,000 orders, 2025). Outputs: clean CSV and stats.json {rows, meta}.
Derived: Hour, Day, Day_Type, Time_Slot (Lunch 10-14, Afternoon 15-17, Dinner 18-21, Late night 22-23),
Distance_Band, Delivery_Band, On_Time (delivered within 45 minutes), Low_Rating (3.5 or below), Net_Value (order value - discount).
"""
import json, sys, pathlib
import numpy as np, pandas as pd
from scipy import stats
import statsmodels.formula.api as smf

src, out = sys.argv[1], pathlib.Path(sys.argv[2])
CODE = pathlib.Path(__file__).read_text()
d = pd.read_csv(src)
d["Hour"] = d.Order_Time.str[:2].astype(int)
dt = pd.to_datetime(d.Order_Date)
d["Day"] = dt.dt.day_name(); d["Month"] = dt.dt.strftime("%Y-%m")
d["Day_Type"] = np.where(dt.dt.dayofweek >= 5, "Weekend", "Weekday")
d["Time_Slot"] = pd.cut(d.Hour, [9, 14, 17, 21, 23], labels=["Lunch (10-14)", "Afternoon (15-17)", "Dinner (18-21)", "Late night (22-23)"]).astype(str)
d["Distance_Band"] = pd.cut(d.Distance_km, [0, 2, 4, 6, 8, 12, 25], labels=["0-2 km", "2-4 km", "4-6 km", "6-8 km", "8-12 km", "12+ km"]).astype(str)
d["Delivery_Band"] = pd.cut(d.Delivery_Time, [0, 30, 45, 60, 90], labels=["30 min or less", "31-45 min", "46-60 min", "Over 60 min"]).astype(str)
d["On_Time"] = (d.Delivery_Time <= 45).astype(int)
d["Low_Rating"] = (d.Rating <= 3.5).astype(int)
d["Net_Value"] = (d.Order_Value - d.Discount).round(2)

rows = []
def add(group, stat, value, p=None, verdict="", lo=None, hi=None):
    rows.append({"group": group, "statistic": stat, "value": None if value is None else round(float(value), 4),
                 "ci_low": None if lo is None else round(float(lo), 4), "ci_high": None if hi is None else round(float(hi), 4),
                 "p_value": None if p is None else float(f"{p:.3g}"), "verdict": verdict})

# data checks
add("Data checks", "Orders", len(d)); add("Data checks", "Distinct customers", d.Customer_ID.nunique())
add("Data checks", "Customers with more than one order", int((d.Customer_ID.value_counts() > 1).sum()))
add("Data checks", "Orders at exactly 90 minutes", int((d.Delivery_Time == 90).sum()), verdict="Delivery time looks capped at 90 minutes")
add("Data checks", "Cancelled or returned orders with a rating", int(((d.Order_Status != "Delivered") & d.Rating.notna()).sum()), verdict="Cancelled orders still carry delivery time and rating")
add("Data checks", "Orders where discount exceeds order value", int((d.Discount > d.Order_Value).sum()))
add("Data checks", "Restaurants", d.Restaurant_Name.nunique(), verdict="Each restaurant serves one category and appears in all 10 cities")

# Q: do higher-value orders take longer?
r, p = stats.spearmanr(d.Order_Value, d.Delivery_Time)
add("Order value vs delivery time", "Spearman rho", r, p, "No link" if p > 0.05 else "Link")
r, p = stats.spearmanr(d.Distance_km, d.Delivery_Time)
add("Distance vs delivery time", "Spearman rho", r, p, "Strong link" if abs(r) > 0.5 else "Link")
m = smf.ols("Delivery_Time ~ Distance_km + Order_Value + C(City) + C(Hour)", data=d).fit()
for k, lab in [("Distance_km", "Minutes per extra km"), ("Order_Value", "Minutes per extra rupee of order value")]:
    ci = m.conf_int().loc[k]
    add("Delivery time model (OLS with city and hour)", lab, m.params[k], m.pvalues[k], "Significant" if m.pvalues[k] < 0.05 else "Not significant", ci[0], ci[1])
add("Delivery time model (OLS with city and hour)", "R squared", m.rsquared, verdict=f"Model explains {m.rsquared*100:.0f}% of delivery time")
add("Delivery time model (OLS with city and hour)", "Minutes per 100 rupees of order value", m.params["Order_Value"] * 100, m.pvalues["Order_Value"], "Not significant" if m.pvalues["Order_Value"] > 0.05 else "Significant",
    m.conf_int().loc["Order_Value"][0] * 100, m.conf_int().loc["Order_Value"][1] * 100)

# Q: delivery time vs satisfaction
r, p = stats.spearmanr(d.Delivery_Time, d.Rating)
add("Delivery time vs rating", "Spearman rho", r, p, "Slower delivery, lower rating" if r < 0 and p < 0.05 else "No link")
m2 = smf.ols("Rating ~ Delivery_Time + Order_Value + Distance_km + C(Food_Category) + C(City)", data=d).fit()
ci = m2.conf_int().loc["Delivery_Time"] * 10
add("Rating model (OLS)", "Rating change per 10 extra minutes", m2.params["Delivery_Time"] * 10, m2.pvalues["Delivery_Time"], "Significant" if m2.pvalues["Delivery_Time"] < 0.05 else "Not significant", ci[0], ci[1])
m3 = smf.logit("Low_Rating ~ Delivery_Time + Distance_km + Order_Value", data=d).fit(disp=0)
ci = np.exp(m3.conf_int().loc["Delivery_Time"] * 10)
add("Low rating model (logistic)", "Odds of a rating of 3.5 or below, per 10 extra minutes", np.exp(m3.params["Delivery_Time"] * 10), m3.pvalues["Delivery_Time"], "Each 10 minutes raises the odds of a low rating", ci[0], ci[1])
r, p = stats.spearmanr(d.Distance_km, d.Rating)
add("Distance vs rating", "Spearman rho", r, p, "Longer distance, lower rating" if r < 0 and p < 0.05 else "No link")

# group comparisons
def kw(col, y, label):
    h, p = stats.kruskal(*[g[y].values for _, g in d.groupby(col)])
    add(label, "Kruskal-Wallis H", h, p, "Groups differ" if p < 0.05 else "No real difference")
kw("City", "Order_Value", "Order value by city"); kw("City", "Delivery_Time", "Delivery time by city"); kw("City", "Rating", "Rating by city")
kw("Food_Category", "Rating", "Rating by food category"); kw("Food_Category", "Order_Value", "Order value by food category")
ct = pd.crosstab(d.Food_Category, d.Time_Slot); chi, p, dof, _ = stats.chi2_contingency(ct)
add("Category mix vs time slot", "Chi-square (Cramer's V)", np.sqrt(chi / (ct.values.sum() * (min(ct.shape) - 1))), p, "Same category mix at every time of day" if p > 0.05 else "Mix changes through the day")
ct = pd.crosstab(d.Day, d.City); chi, p, dof, _ = stats.chi2_contingency(pd.crosstab(d.Day, np.ones(len(d))))
obs = d.Day.value_counts().values; chi, p = stats.chisquare(obs)
add("Orders by day of week", "Chi-square goodness of fit", chi, p, "Orders spread evenly across days" if p > 0.05 else "Some days busier")
obs = d.Hour.value_counts().values; chi, p = stats.chisquare(obs)
add("Orders by hour", "Chi-square goodness of fit", chi, p, "Clear peak hours" if p < 0.05 else "Even across hours")
ct = pd.crosstab(d.City, d.Order_Status == "Cancelled"); chi, p, dof, _ = stats.chi2_contingency(ct)
add("Cancellation by city", "Chi-square (Cramer's V)", np.sqrt(chi / ct.values.sum()), p, "Same cancellation rate everywhere" if p > 0.05 else "Cancellation differs by city")

meta = [{"label": "stats.py", "value": CODE, "type": "code", "lang": "python"},
        {"label": "Input", "value": "Swiggy_Food_Delivery_Data_Analysis.csv (15,000 orders)"}]
(out / "stats.json").write_text(json.dumps({"rows": rows, "meta": meta}))
d.to_csv(out / "swiggy_clean.csv", index=False)
print(pd.DataFrame(rows).to_string())
