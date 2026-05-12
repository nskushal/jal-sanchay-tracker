package com.example.jalsanchaytracker

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.example.jalsanchaytracker.ui.theme.JalSanchayTrackerTheme
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter

// Data Model
data class WaterActivity(
    val id: Int,
    val title: String,
    val litersSaved: Int,
    val timestamp: LocalDateTime,
    val icon: ImageVector
)

data class WaterTip(
    val title: String,
    val description: String,
    val icon: ImageVector
)

// ViewModel
class JalSanchayViewModel : ViewModel() {
    var activities = mutableStateListOf<WaterActivity>()
        private set

    var totalSaved = derivedStateOf {
        activities.sumOf { it.litersSaved }
    }

    var dailyGoal = 50 // Liters

    fun addActivity(title: String, liters: Int, icon: ImageVector) {
        activities.add(0, WaterActivity(
            id = activities.size + 1,
            title = title,
            litersSaved = liters,
            timestamp = LocalDateTime.now(),
            icon = icon
        ))
    }

    val tips = listOf(
        WaterTip("Fix Leaks", "A small drip can waste 20 liters a day. Check your faucets!", Icons.Default.Build),
        WaterTip("Rainwater Harvesting", "Collect rainwater for gardening and cleaning.", Icons.Default.CloudDownload),
        WaterTip("Short Showers", "Reducing shower time by 2 minutes saves 15 liters.", Icons.Default.Shower),
        WaterTip("Reuse RO Water", "Use the wastewater from RO purifiers for mopping or plants.", Icons.Default.RestartAlt),
        WaterTip("Full Loads", "Only run washing machines and dishwashers with full loads.", Icons.Default.LocalLaundryService)
    )
}

// Main Activity
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            JalSanchayTrackerTheme {
                JalSanchayApp()
            }
        }
    }
}

sealed class Screen(val route: String, val title: String, val icon: ImageVector) {
    object Home : Screen("home", "Home", Icons.Default.Home)
    object History : Screen("history", "History", Icons.Default.History)
    object Tips : Screen("tips", "Tips", Icons.Default.Lightbulb)
    object AddActivity : Screen("add", "Add", Icons.Default.Add)
}

@Composable
fun JalSanchayApp() {
    val navController = rememberNavController()
    val viewModel: JalSanchayViewModel = viewModel()
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route

    Scaffold(
        bottomBar = {
            NavigationBar {
                val items = listOf(Screen.Home, Screen.History, Screen.Tips)
                items.forEach { screen ->
                    NavigationBarItem(
                        icon = { Icon(screen.icon, contentDescription = screen.title) },
                        label = { Text(screen.title) },
                        selected = currentRoute == screen.route,
                        onClick = {
                            navController.navigate(screen.route) {
                                popUpTo(navController.graph.startDestinationId)
                                launchSingleTop = true
                            }
                        }
                    )
                }
            }
        },
        floatingActionButton = {
            if (currentRoute == Screen.Home.route) {
                FloatingActionButton(onClick = { navController.navigate(Screen.AddActivity.route) }) {
                    Icon(Icons.Default.Add, contentDescription = "Add Activity")
                }
            }
        }
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = Screen.Home.route,
            modifier = Modifier.padding(innerPadding)
        ) {
            composable(Screen.Home.route) { HomeScreen(viewModel, navController) }
            composable(Screen.History.route) { HistoryScreen(viewModel) }
            composable(Screen.Tips.route) { TipsScreen(viewModel) }
            composable(Screen.AddActivity.route) { AddActivityScreen(viewModel, navController) }
        }
    }
}

@Composable
fun HomeScreen(viewModel: JalSanchayViewModel, navController: NavHostController) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            text = "Jal Sanchay Tracker",
            style = MaterialTheme.typography.headlineMedium,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.primary
        )
        Spacer(modifier = Modifier.height(24.dp))

        // Water Progress Circle
        Box(
            modifier = Modifier
                .size(200.dp)
                .clip(CircleShape)
                .background(MaterialTheme.colorScheme.primaryContainer),
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = "${viewModel.totalSaved.value}",
                    style = MaterialTheme.typography.displayLarge,
                    fontWeight = FontWeight.Black,
                    color = MaterialTheme.colorScheme.onPrimaryContainer
                )
                Text(
                    text = "Liters Saved",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onPrimaryContainer
                )
            }
        }

        Spacer(modifier = Modifier.height(32.dp))

        Card(
            modifier = Modifier.fillMaxWidth(),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Text(
                    text = "Daily Goal Progress",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(8.dp))
                val progressValue = if (viewModel.dailyGoal > 0) viewModel.totalSaved.value.toFloat() / viewModel.dailyGoal else 0f
                val progress = progressValue.coerceIn(0f, 1f)
                LinearProgressIndicator(
                    progress = { progress },
                    modifier = Modifier.fillMaxWidth().height(12.dp).clip(RoundedCornerShape(6.dp))
                )
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "${(progress * 100).toInt()}% of daily goal reached",
                    style = MaterialTheme.typography.bodySmall
                )
            }
        }

        Spacer(modifier = Modifier.height(24.dp))

        Text(
            text = "Recent Activities",
            modifier = Modifier.fillMaxWidth(),
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold
        )
        Spacer(modifier = Modifier.height(8.dp))

        LazyColumn(modifier = Modifier.weight(1f)) {
            items(viewModel.activities.take(3)) { activity ->
                ActivityItem(activity)
            }
        }
    }
}

@Composable
fun ActivityItem(activity: WaterActivity) {
    val formatter = DateTimeFormatter.ofPattern("HH:mm, dd MMM")
    Card(
        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                activity.icon,
                contentDescription = null,
                modifier = Modifier.size(32.dp),
                tint = MaterialTheme.colorScheme.primary
            )
            Spacer(modifier = Modifier.width(16.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(text = activity.title, fontWeight = FontWeight.SemiBold)
                Text(text = activity.timestamp.format(formatter), style = MaterialTheme.typography.bodySmall)
            }
            Text(
                text = "+${activity.litersSaved} L",
                color = Color(0xFF2E7D32),
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp
            )
        }
    }
}

@Composable
fun AddActivityScreen(viewModel: JalSanchayViewModel, navController: NavHostController) {
    var title by remember { mutableStateOf("") }
    var liters by remember { mutableStateOf("") }
    val options = listOf(
        "Fixed Leak" to Icons.Default.Build,
        "Rainwater Harvest" to Icons.Default.Cloud,
        "Reuse Water" to Icons.Default.RestartAlt,
        "Shorter Shower" to Icons.Default.Shower,
        "Other" to Icons.Default.Opacity
    )
    var selectedOption by remember { mutableStateOf(options[0]) }

    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(text = "Add Water Saving Activity", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Spacer(modifier = Modifier.height(24.dp))

        OutlinedTextField(
            value = title,
            onValueChange = { title = it },
            label = { Text("Activity Title") },
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(modifier = Modifier.height(16.dp))

        OutlinedTextField(
            value = liters,
            onValueChange = { if (it.all { char -> char.isDigit() }) liters = it },
            label = { Text("Liters Saved") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(modifier = Modifier.height(24.dp))

        Text(text = "Select Type", modifier = Modifier.fillMaxWidth(), fontWeight = FontWeight.Bold)
        Spacer(modifier = Modifier.height(8.dp))

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceAround) {
            options.forEach { option ->
                IconButton(
                    onClick = {
                        selectedOption = option
                        title = option.first
                    },
                    modifier = Modifier.background(
                        if (selectedOption == option) MaterialTheme.colorScheme.primaryContainer else Color.Transparent,
                        CircleShape
                    )
                ) {
                    Icon(option.second, contentDescription = option.first)
                }
            }
        }

        Spacer(modifier = Modifier.weight(1f))

        Button(
            onClick = {
                if (title.isNotEmpty() && liters.isNotEmpty()) {
                    viewModel.addActivity(title, liters.toInt(), selectedOption.second)
                    navController.popBackStack()
                }
            },
            modifier = Modifier.fillMaxWidth().height(56.dp)
        ) {
            Text("Save Activity")
        }
    }
}

@Composable
fun HistoryScreen(viewModel: JalSanchayViewModel) {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text(text = "Saving History", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Spacer(modifier = Modifier.height(16.dp))

        if (viewModel.activities.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text(text = "No activities logged yet.")
            }
        } else {
            LazyColumn {
                items(viewModel.activities) { activity ->
                    ActivityItem(activity)
                }
            }
        }
    }
}

@Composable
fun TipsScreen(viewModel: JalSanchayViewModel) {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text(text = "Water Saving Tips", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Spacer(modifier = Modifier.height(16.dp))

        LazyColumn {
            items(viewModel.tips) { tip ->
                Card(
                    modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)
                ) {
                    Row(modifier = Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(tip.icon, contentDescription = null, modifier = Modifier.size(40.dp), tint = MaterialTheme.colorScheme.primary)
                        Spacer(modifier = Modifier.width(16.dp))
                        Column {
                            Text(text = tip.title, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                            Text(text = tip.description, style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                }
            }
        }
    }
}
